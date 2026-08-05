import { describe, it, expect } from "vitest";
import { translateRequest } from "../src/main/openrouter/translate-request.js";
import { ResponsesStreamTranslator } from "../src/main/openrouter/translate-stream.js";
import { catalogJson } from "../src/main/openrouter/catalog.js";

describe("translateRequest", () => {
  it("maps string input to a user message", () => {
    const r = translateRequest({ model: "m", input: "hello", stream: true });
    expect(r.messages).toEqual([{ role: "user", content: [{ type: "text", text: "hello" }] }]);
    expect(r.stream_options).toEqual({ include_usage: true });
  });
  it("prepends instructions as a system message", () => {
    const r = translateRequest({ model: "m", instructions: "be terse", input: "hi" });
    expect(r.messages[0]).toEqual({ role: "system", content: "be terse" });
  });
  it("maps message items with text parts", () => {
    const r = translateRequest({ model: "m", input: [
      { type: "message", role: "user", content: [{ type: "input_text", text: "a" }] },
      { type: "message", role: "assistant", content: [{ type: "output_text", text: "b" }] },
    ]});
    expect(r.messages[0]).toEqual({ role: "user", content: [{ type: "text", text: "a" }] });
    expect(r.messages[1]).toEqual({ role: "assistant", content: [{ type: "text", text: "b" }] });
  });
  it("maps function tools and function_call items", () => {
    const r = translateRequest({
      model: "m",
      input: [
        { type: "function_call", call_id: "c1", name: "bash", arguments: "{\"cmd\":\"ls\"}" },
        { type: "function_call_output", call_id: "c1", output: "file.txt" },
      ],
      tools: [{ type: "function", name: "bash", description: "run", parameters: { type: "object" } }],
    });
    expect(r.tools).toEqual([{ type: "function", function: { name: "bash", description: "run", parameters: { type: "object" } } }]);
    expect(r.messages[0]).toEqual({ role: "assistant", content: null, tool_calls: [
      { id: "c1", type: "function", function: { name: "bash", arguments: "{\"cmd\":\"ls\"}" } },
    ]});
    expect(r.messages[1]).toEqual({ role: "tool", tool_call_id: "c1", content: "file.txt" });
  });
  it("maps max_output_tokens and effort", () => {
    const r = translateRequest({ model: "m", input: "x", max_output_tokens: 512, reasoning: { effort: "high" } });
    expect(r.max_tokens).toBe(512);
    expect(r.reasoning).toEqual({ effort: "high" });
  });
});

describe("ResponsesStreamTranslator", () => {
  it("emits the Responses SSE lifecycle for a text reply", () => {
    const t = new ResponsesStreamTranslator("resp_1", "m");
    const open = t.push({ id: "c1", choices: [{ delta: { role: "assistant" } }] });
    const d1 = t.push({ id: "c1", choices: [{ delta: { content: "Hel" } }] });
    const d2 = t.push({ id: "c1", choices: [{ delta: { content: "lo" } }] });
    const end = t.finish({ prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 });
    const names = [...open, ...d1, ...d2, ...end].map(([n]) => n);
    expect(names).toEqual([
      "response.created", "response.output_item.added", "response.content_part.added",
      "response.output_text.delta", "response.output_text.delta",
      "response.output_text.done", "response.content_part.done",
      "response.output_item.done", "response.completed",
    ]);
    expect(d1[2][1]).toMatchObject({ delta: "Hel" });
    expect(end.at(-1)![1]).toMatchObject({ response: { status: "completed", usage: { input_tokens: 3, output_tokens: 2, total_tokens: 5 } } });
  });
  it("emits function_call items for tool calls", () => {
    const t = new ResponsesStreamTranslator("resp_2", "m");
    t.push({ id: "c1", choices: [{ delta: { role: "assistant", tool_calls: [
      { index: 0, id: "call_9", function: { name: "bash", arguments: "" } },
    ] } }] });
    const d = t.push({ id: "c1", choices: [{ delta: { tool_calls: [
      { index: 0, function: { arguments: "{\"cmd\":" } },
    ] } }] });
    const end = t.finish();
    const names = [...d, ...end].map(([n]) => n);
    expect(names).toContain("response.function_call_arguments.delta");
    expect(names).toContain("response.function_call_arguments.done");
  });
});

describe("catalogJson", () => {
  it("matches the Meta catalog shape", () => {
    const c: any = catalogJson([{ id: "cohere/north-mini-code:free", name: "North Mini Code (free)" }]);
    expect(c.default_model).toBe("cohere/north-mini-code:free");
    expect(c.rows[0].provider).toBe("meta");
    expect(c.rows).toHaveLength(1);
  });
});
