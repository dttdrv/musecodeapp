import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseEnvelopeLine, payloadKind, toAppEvent } from "../src/index.js";

const lines = readFileSync(new URL("./fixtures/echo-turn.jsonl", import.meta.url), "utf8")
  .split("\n").filter(Boolean);

describe("parseEnvelopeLine", () => {
  it("parses every fixture line", () => {
    for (const line of lines) {
      const env = parseEnvelopeLine(line);
      expect(env, line.slice(0, 120)).not.toBeNull();
      expect(env!.schema_version).toBe(1);
      expect(env!.payload_type).toBeTypeOf("string");
    }
  });
  it("returns null for non-JSON lines", () => {
    expect(parseEnvelopeLine("muse: workspace root: /tmp (explicit)")).toBeNull();
    expect(parseEnvelopeLine("")).toBeNull();
  });
});

describe("payloadKind", () => {
  it("finds the assistant text stream and terminal event", () => {
    const kinds = lines.map((l) => payloadKind(parseEnvelopeLine(l)!).kind);
    expect(kinds).toContain("run_output_delta");
    expect(kinds).toContain("run_terminal");
  });
  it("maps unknown payload_types to unknown without throwing", () => {
    const env = parseEnvelopeLine(JSON.stringify({
      schema_version: 1, id: "x", stream: { kind: "session", id: "s" },
      sequence: 1, record_type: "event", durability: "durable",
      payload_type: "future.thing.v9", payload: { kind: "brand_new" },
    }))!;
    expect(payloadKind(env).kind).toBe("unknown");
  });
});

describe("toAppEvent", () => {
  const envs = lines.map((l) => parseEnvelopeLine(l)!);
  it("emits text_delta for run.output.delta", () => {
    const deltas = envs.map(toAppEvent).filter((e) => e?.type === "text_delta");
    expect(deltas.length).toBeGreaterThan(0);
    expect((deltas[0] as any).text).toContain("echo:");
  });
  it("emits exactly one terminal with completed status", () => {
    const terms = envs.map(toAppEvent).filter((e) => e?.type === "terminal");
    expect(terms).toHaveLength(1);
    expect((terms[0] as any).status).toBe("completed");
  });
  it("maps task lifecycle to task events with phase", () => {
    const tasks = envs.map(toAppEvent).filter((e) => e?.type === "task");
    for (const t of tasks) expect((t as any).phase).toBeTypeOf("string");
  });
});
