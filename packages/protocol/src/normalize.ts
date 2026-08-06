import type { Envelope } from "./envelope.js";
import { payloadKind } from "./payloads.js";

export type AppEvent =
  | { type: "text_delta"; text: string }
  | {
      type: "task";
      taskId: string;
      phase: string;
      taskKind?: string;
      toolName?: string;
      summary?: string;
      detail?: string;
      statusMessage?: string;
    }
  | { type: "thinking"; active: boolean; durationMs?: number }
  | { type: "terminal"; status: "completed" | "failed"; text?: string; reason?: string | null }
  | { type: "error"; message: string; retryable: boolean };

const TOOL_PREFIX = "tool.";
const DETAIL_TAIL = 500;
const COMMAND_HEAD = 80;

interface ToolTaskState {
  taskKind: string;
  toolName: string;
  summary?: string;
  detail?: string;
  exitCode?: number | null;
}

function tail(s: string, n: number): string {
  return s.length > n ? s.slice(s.length - n) : s;
}

// Best-effort parse of task.lifecycle.output event.chunk (a JSON string).
function applyOutputChunk(state: ToolTaskState, chunk: unknown): void {
  if (typeof chunk !== "string") return;
  let j: any;
  try { j = JSON.parse(chunk); } catch { return; }
  if (!j || typeof j !== "object") return;
  if (state.toolName === "bash") {
    const command = typeof j.command === "string" ? j.command : "";
    const description = typeof j.description === "string" ? j.description : "";
    if (description || command) state.summary = `bash: ${description || command.slice(0, COMMAND_HEAD)}`;
    if (typeof j.output === "string" && j.output) state.detail = tail(j.output, DETAIL_TAIL);
    if (typeof j.exit_code === "number") state.exitCode = j.exit_code;
  } else {
    const out = [j.output, j.result, j.text, j.content].find((v) => typeof v === "string" && v);
    if (typeof out === "string") state.detail = tail(out, DETAIL_TAIL);
    if (typeof j.exit_code === "number") state.exitCode = j.exit_code;
  }
}

// Best-effort enrichment from task.lifecycle.tool_delta events (shape varies by tool).
function applyToolDelta(state: ToolTaskState, event: Record<string, any>): boolean {
  const hint = [event.command, event.display, event.display_text, event.text, event.name]
    .find((v) => typeof v === "string" && (v as string).trim()) as string | undefined;
  if (!hint) return false;
  state.summary = `${state.toolName}: ${hint.trim().slice(0, COMMAND_HEAD)}`;
  return true;
}

function isModelResponse(taskKind: string | undefined): boolean {
  return !!taskKind && taskKind.startsWith("model.") && taskKind.includes(".response");
}

export interface AppEventMapper {
  map(env: Envelope): AppEvent | null;
}

// Stateful: tool tasks are only tracked once proposed with a tool.* task_kind,
// and thinking brackets model.*.response started/completed. One mapper per turn.
export function createAppEventMapper(now: () => number = Date.now): AppEventMapper {
  const toolTasks = new Map<string, ToolTaskState>();
  // taskId → started-at ms (model response tasks); presence also marks "known".
  const modelTasks = new Map<string, number | null>();

  function taskEvent(taskId: string, phase: string, state: ToolTaskState): AppEvent {
    return {
      type: "task",
      taskId,
      phase,
      taskKind: state.taskKind,
      toolName: state.toolName,
      summary: state.summary,
      detail: state.detail,
    };
  }

  function mapLifecycle(phase: string, taskId: string, taskKind: string | undefined, event?: Record<string, any>): AppEvent | null {
    if (!taskId) return null;

    if (phase === "proposed") {
      if (taskKind?.startsWith(TOOL_PREFIX)) {
        const toolName = taskKind.slice(TOOL_PREFIX.length);
        const state: ToolTaskState = { taskKind, toolName, summary: toolName };
        toolTasks.set(taskId, state);
        return { type: "task", taskId, phase: "proposed", taskKind, toolName, summary: state.summary };
      }
      if (isModelResponse(taskKind)) modelTasks.set(taskId, null);
      return null; // reminder.*, approval.*, other model.* → ignored
    }

    const tool = toolTasks.get(taskId);
    if (tool) {
      switch (phase) {
        case "started":
          return taskEvent(taskId, "running", tool);
        case "status": {
          const message = typeof event?.message === "string" ? event.message : undefined;
          if (!message) return null;
          return {
            type: "task",
            taskId,
            phase: "status",
            taskKind: tool.taskKind,
            toolName: tool.toolName,
            summary: tool.summary,
            detail: tool.detail,
            statusMessage: message,
          };
        }
        case "output":
          applyOutputChunk(tool, event?.chunk);
          return taskEvent(taskId, "output", tool);
        case "tool_delta":
          return applyToolDelta(tool, event ?? {}) ? taskEvent(taskId, "status", tool) : null;
        case "completed":
          return taskEvent(taskId, tool.exitCode != null && tool.exitCode !== 0 ? "failed" : "completed", tool);
        case "failed":
        case "cancelled":
          return taskEvent(taskId, "failed", tool);
        default:
          return null; // accepted/scheduled/side_effect_intent/…
      }
    }

    if (modelTasks.has(taskId)) {
      if (phase === "started") {
        modelTasks.set(taskId, now());
        return { type: "thinking", active: true };
      }
      if (phase === "completed" || phase === "failed" || phase === "cancelled") {
        const startedAt = modelTasks.get(taskId);
        modelTasks.delete(taskId);
        return {
          type: "thinking",
          active: false,
          ...(startedAt != null ? { durationMs: Math.max(0, now() - startedAt) } : {}),
        };
      }
    }
    return null;
  }

  return {
    map(env: Envelope): AppEvent | null {
      const p = payloadKind(env);
      switch (p.kind) {
        case "run_output_delta":
          return { type: "text_delta", text: p.text };
        case "run_terminal":
          return { type: "terminal", status: p.terminal === "completed" ? "completed" : "failed", text: p.text, reason: p.reason };
        case "task_lifecycle":
          return mapLifecycle(p.phase, p.taskId, p.taskKind, p.event);
        default:
          return null;
      }
    },
  };
}
