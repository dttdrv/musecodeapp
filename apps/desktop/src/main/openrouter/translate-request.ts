// Responses API -> OpenRouter chat/completions.
export interface ResponsesRequest {
  model: string;
  input?: unknown;
  instructions?: string;
  tools?: unknown[];
  tool_choice?: unknown;
  temperature?: number;
  top_p?: number;
  max_output_tokens?: number;
  reasoning?: { effort?: string };
  stream?: boolean;
}

export interface OpenRouterChatRequest {
  model: string;
  messages: unknown[];
  tools?: unknown[];
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  reasoning?: { effort?: string };
  stream?: boolean;
  stream_options?: { include_usage: boolean };
}

function contentParts(content: unknown): unknown[] {
  if (typeof content === "string") return [{ type: "text", text: content }];
  if (!Array.isArray(content)) return [];
  return content.map((p: any) => {
    if (p?.type === "input_text" || p?.type === "output_text" || p?.type === "text")
      return { type: "text", text: p.text ?? "" };
    if (p?.type === "input_image")
      return { type: "image_url", image_url: { url: p.image_url } };
    return { type: "text", text: "" };
  });
}

export function translateRequest(req: ResponsesRequest): OpenRouterChatRequest {
  const messages: unknown[] = [];
  if (req.instructions) messages.push({ role: "system", content: req.instructions });
  const input = typeof req.input === "string"
    ? [{ type: "message", role: "user", content: [{ type: "input_text", text: req.input }] }]
    : Array.isArray(req.input) ? req.input : [];
  for (const item of input as any[]) {
    if (item?.type === "message" || (!item?.type && item?.role)) {
      messages.push({ role: item.role ?? "user", content: contentParts(item.content) });
    } else if (item?.type === "function_call") {
      messages.push({
        role: "assistant", content: null,
        tool_calls: [{ id: item.call_id, type: "function", function: { name: item.name, arguments: item.arguments ?? "" } }],
      });
    } else if (item?.type === "function_call_output") {
      messages.push({ role: "tool", tool_call_id: item.call_id, content: typeof item.output === "string" ? item.output : JSON.stringify(item.output) });
    }
  }
  const out: OpenRouterChatRequest = {
    model: req.model,
    messages,
    stream: req.stream ?? true,
  };
  if (out.stream) out.stream_options = { include_usage: true };
  if (req.tools) out.tools = (req.tools as any[]).map((t) => ({
    type: "function",
    function: { name: t.name, description: t.description, parameters: t.parameters },
  }));
  if (req.temperature !== undefined) out.temperature = req.temperature;
  if (req.top_p !== undefined) out.top_p = req.top_p;
  if (req.max_output_tokens !== undefined) out.max_tokens = req.max_output_tokens;
  if (req.reasoning?.effort) out.reasoning = { effort: req.reasoning.effort };
  return out;
}
