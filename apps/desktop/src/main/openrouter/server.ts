import http from "node:http";
import { translateRequest } from "./translate-request.js";
import { ResponsesStreamTranslator } from "./translate-stream.js";
import { catalogJson } from "./catalog.js";

export const FREE_MODELS = [
  { id: "cohere/north-mini-code:free", name: "North Mini Code (free)" },
  { id: "poolside/laguna-s-2.1:free", name: "Laguna S 2.1 (free)" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", name: "Nemotron 3 Ultra (free)" },
  { id: "google/gemma-4-31b-it:free", name: "Gemma 4 31B (free)" },
];

function writeSse(res: http.ServerResponse, events: Array<[string, unknown]>): void {
  for (const [event, data] of events) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function startAdapter(opts: { apiKey: string; model: string }): Promise<{ port: number; close(): Promise<void> }> {
  const server = http.createServer(async (req, res) => {
    const body = await new Promise<string>((r) => {
      let b = "";
      req.on("data", (c) => (b += c));
      req.on("end", () => r(b));
    });
    if (req.method === "GET" && req.url === "/muse-code/models") {
      res.writeHead(200, { "content-type": "application/json", "x-api-version": "1.0.0" });
      return res.end(JSON.stringify(catalogJson(FREE_MODELS)));
    }
    if (req.method === "POST" && req.url === "/v1/responses") {
      let parsed: any = {};
      try { parsed = JSON.parse(body || "{}"); } catch { /* fall through */ }
      parsed.model = opts.model;
      let upstream: Response;
      try {
        upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: { authorization: `Bearer ${opts.apiKey}`, "content-type": "application/json" },
          body: JSON.stringify(translateRequest(parsed)),
        });
      } catch (e: any) {
        res.writeHead(200, { "content-type": "text/event-stream", "x-api-version": "1.0.0" });
        writeSse(res, [["response.failed", { response: { status: "failed", error: { message: `openrouter unreachable: ${e.message}` } } }]]);
        return res.end("data: [DONE]\n\n");
      }
      if (!upstream.ok || !upstream.body) {
        const detail = await upstream.text().catch(() => "");
        res.writeHead(200, { "content-type": "text/event-stream", "x-api-version": "1.0.0" });
        writeSse(res, [["response.failed", { response: { status: "failed", error: { message: `openrouter ${upstream.status}: ${detail.slice(0, 300)}` } } }]]);
        return res.end("data: [DONE]\n\n");
      }
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", "x-api-version": "1.0.0" });
      const t = new ResponsesStreamTranslator(`resp_${Date.now()}`, opts.model);
      const decoder = new TextDecoder();
      let buffer = "";
      let usage: any;
      try {
        for await (const chunk of upstream.body as any) {
          buffer += decoder.decode(chunk as Uint8Array, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (!data || data === "[DONE]") continue;
            const j = JSON.parse(data);
            if (j.usage) usage = j.usage;
            writeSse(res, t.push(j));
          }
        }
      } catch { /* upstream died mid-stream; finish what we have */ }
      writeSse(res, t.finish(usage));
      return res.end("data: [DONE]\n\n");
    }
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return {
    port: (server.address() as any).port,
    close: () => new Promise((r) => server.close(() => r())),
  };
}
