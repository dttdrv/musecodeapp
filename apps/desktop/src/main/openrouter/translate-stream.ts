// OpenRouter chat.completion.chunk -> Responses API SSE event sequence.
type Event = [string, unknown];

export class ResponsesStreamTranslator {
  private msgId = "msg_1";
  private text = "";
  private opened = false;
  private toolOpen = new Map<number, { callId: string; name: string; args: string; itemId: string }>();

  constructor(private responseId: string, private model: string) {}

  push(chunk: any): Event[] {
    const events: Event[] = [];
    if (!this.opened) {
      this.opened = true;
      events.push(["response.created", { response: {
        id: this.responseId, object: "response", created_at: Math.floor(Date.now() / 1000),
        model: this.model, status: "in_progress", output: [],
      } }]);
    }
    const delta = chunk?.choices?.[0]?.delta ?? {};
    if (typeof delta.content === "string" && delta.content) {
      if (this.text === "") {
        events.push(["response.output_item.added", { output_index: 0, item: {
          id: this.msgId, type: "message", role: "assistant", status: "in_progress", content: [],
        } }]);
        events.push(["response.content_part.added", { item_id: this.msgId, output_index: 0, content_index: 0,
          part: { type: "output_text", text: "" } }]);
      }
      this.text += delta.content;
      events.push(["response.output_text.delta", { item_id: this.msgId, output_index: 0, content_index: 0, delta: delta.content }]);
    }
    for (const tc of delta.tool_calls ?? []) {
      const idx = tc.index ?? 0;
      if (!this.toolOpen.has(idx)) {
        const entry = { callId: tc.id ?? `call_${idx}`, name: tc.function?.name ?? "", args: "", itemId: `fc_${idx}` };
        this.toolOpen.set(idx, entry);
        events.push(["response.output_item.added", { output_index: idx + 1, item: {
          id: entry.itemId, type: "function_call", call_id: entry.callId, name: entry.name, arguments: "", status: "in_progress",
        } }]);
      }
      const entry = this.toolOpen.get(idx)!;
      if (tc.function?.arguments) {
        entry.args += tc.function.arguments;
        events.push(["response.function_call_arguments.delta", { item_id: entry.itemId, output_index: idx + 1, delta: tc.function.arguments }]);
      }
    }
    return events;
  }

  finish(usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }): Event[] {
    const events: Event[] = [];
    if (this.text !== "") {
      events.push(["response.output_text.done", { item_id: this.msgId, output_index: 0, content_index: 0, text: this.text }]);
      events.push(["response.content_part.done", { item_id: this.msgId, output_index: 0, content_index: 0,
        part: { type: "output_text", text: this.text } }]);
      events.push(["response.output_item.done", { output_index: 0, item: {
        id: this.msgId, type: "message", role: "assistant", status: "completed",
        content: [{ type: "output_text", text: this.text }],
      } }]);
    }
    for (const [idx, t] of this.toolOpen) {
      events.push(["response.function_call_arguments.done", { item_id: t.itemId, output_index: idx + 1, arguments: t.args }]);
      events.push(["response.output_item.done", { output_index: idx + 1, item: {
        id: t.itemId, type: "function_call", call_id: t.callId, name: t.name, arguments: t.args, status: "completed",
      } }]);
    }
    events.push(["response.completed", { response: {
      id: this.responseId, status: "completed",
      usage: {
        input_tokens: usage?.prompt_tokens ?? 0,
        output_tokens: usage?.completion_tokens ?? 0,
        total_tokens: usage?.total_tokens ?? 0,
      },
    } }]);
    return events;
  }
}
