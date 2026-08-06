import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseEnvelopeLine, payloadKind, createAppEventMapper } from "../src/index.js";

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

describe("createAppEventMapper (echo fixture)", () => {
  const envs = lines.map((l) => parseEnvelopeLine(l)!);
  const mapAll = () => {
    const m = createAppEventMapper();
    return envs.map((e) => m.map(e)).filter((e) => e !== null);
  };
  it("emits text_delta for run.output.delta", () => {
    const deltas = mapAll().filter((e) => e.type === "text_delta");
    expect(deltas.length).toBeGreaterThan(0);
    expect((deltas[0] as any).text).toContain("echo:");
  });
  it("emits exactly one terminal with completed status", () => {
    const terms = mapAll().filter((e) => e.type === "terminal");
    expect(terms).toHaveLength(1);
    expect((terms[0] as any).status).toBe("completed");
  });
  it("ignores reminder.* tasks entirely (no task events in echo fixture)", () => {
    expect(mapAll().filter((e) => e.type === "task")).toHaveLength(0);
  });
  it("brackets model.*.response tasks with thinking events", () => {
    const thinking = mapAll().filter((e) => e.type === "thinking");
    expect(thinking).toHaveLength(2);
    expect(thinking[0]).toEqual({ type: "thinking", active: true });
    expect(thinking[1]).toMatchObject({ type: "thinking", active: false });
    expect((thinking[1] as any).durationMs).toBeTypeOf("number");
  });
});

describe("createAppEventMapper (tool tasks)", () => {
  let seq = 0;
  const lifecycle = (taskId: string, phase: string, event: Record<string, unknown>) =>
    parseEnvelopeLine(JSON.stringify({
      schema_version: 1, id: `e${++seq}`, stream: { kind: "session", id: "s" },
      sequence: seq, record_type: "event", durability: "durable",
      payload_type: `task.lifecycle.${phase}`,
      payload: { kind: "task_lifecycle", task_id: taskId, event: { kind: phase, task_id: taskId, ...event } },
    }))!;

  it("maps a tool.bash lifecycle with output chunk parsing", () => {
    const m = createAppEventMapper();
    const proposed = m.map(lifecycle("t1", "proposed", { task_kind: "tool.bash" }));
    expect(proposed).toEqual({ type: "task", taskId: "t1", phase: "proposed", taskKind: "tool.bash", toolName: "bash", summary: "bash" });

    expect(m.map(lifecycle("t1", "accepted", {}))).toBeNull();
    expect(m.map(lifecycle("t1", "scheduled", {}))).toBeNull();

    expect(m.map(lifecycle("t1", "started", {}))).toMatchObject({ type: "task", taskId: "t1", phase: "running", toolName: "bash" });

    const status = m.map(lifecycle("t1", "status", { message: "running ls" }));
    expect(status).toMatchObject({ type: "task", taskId: "t1", phase: "status", statusMessage: "running ls" });

    const chunk = JSON.stringify({ command: "ls -la /tmp", description: "list tmp", exit_code: 0, output: "x".repeat(600) });
    const output = m.map(lifecycle("t1", "output", { chunk }));
    expect(output).toMatchObject({ type: "task", taskId: "t1", phase: "output", summary: "bash: list tmp" });
    expect((output as any).detail).toHaveLength(500);

    expect(m.map(lifecycle("t1", "completed", {}))).toMatchObject({ type: "task", taskId: "t1", phase: "completed", summary: "bash: list tmp" });
  });

  it("marks completed tasks failed when exit_code != 0", () => {
    const m = createAppEventMapper();
    m.map(lifecycle("t2", "proposed", { task_kind: "tool.bash" }));
    m.map(lifecycle("t2", "output", { chunk: JSON.stringify({ command: "false", exit_code: 2, output: "boom" }) }));
    expect(m.map(lifecycle("t2", "completed", {}))).toMatchObject({ type: "task", taskId: "t2", phase: "failed" });
  });

  it("maps failed/cancelled to failed and falls back to command when no description", () => {
    const m = createAppEventMapper();
    m.map(lifecycle("t3", "proposed", { task_kind: "tool.bash" }));
    const longCommand = "y".repeat(120);
    m.map(lifecycle("t3", "output", { chunk: JSON.stringify({ command: longCommand }) }));
    expect(m.map(lifecycle("t3", "cancelled", {}))).toMatchObject({
      type: "task", taskId: "t3", phase: "failed", summary: `bash: ${"y".repeat(80)}`,
    });
  });

  it("enriches summary from tool_delta when it carries a command/display field", () => {
    const m = createAppEventMapper();
    m.map(lifecycle("t4", "proposed", { task_kind: "tool.read_file" }));
    const ev = m.map(lifecycle("t4", "tool_delta", { command: "src/index.ts" }));
    expect(ev).toMatchObject({ type: "task", taskId: "t4", toolName: "read_file", summary: "read_file: src/index.ts" });
  });

  it("ignores reminder.*, approval.*, and non-response model.* tasks", () => {
    const m = createAppEventMapper();
    for (const kind of ["reminder.agent.plugin:x:y", "approval.user.request", "model.meta.summarize"]) {
      expect(m.map(lifecycle("t5", "proposed", { task_kind: kind }))).toBeNull();
      expect(m.map(lifecycle("t5", "started", {}))).toBeNull();
      expect(m.map(lifecycle("t5", "completed", {}))).toBeNull();
    }
  });

  it("ignores lifecycle events for unknown task ids", () => {
    const m = createAppEventMapper();
    expect(m.map(lifecycle("ghost", "started", {}))).toBeNull();
    expect(m.map(lifecycle("ghost", "output", { chunk: "{}" }))).toBeNull();
  });

  it("tolerates corrupt output chunks", () => {
    const m = createAppEventMapper();
    m.map(lifecycle("t6", "proposed", { task_kind: "tool.bash" }));
    expect(m.map(lifecycle("t6", "output", { chunk: "not json{" }))).toMatchObject({ type: "task", taskId: "t6", phase: "output", summary: "bash" });
    expect(m.map(lifecycle("t6", "output", {}))).toMatchObject({ type: "task", taskId: "t6", phase: "output" });
  });
});
