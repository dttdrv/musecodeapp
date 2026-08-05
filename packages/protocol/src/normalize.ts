import type { Envelope } from "./envelope.js";
import { payloadKind } from "./payloads.js";

export type AppEvent =
  | { type: "text_delta"; text: string }
  | { type: "task"; taskId: string; phase: string; taskKind?: string; summary?: string }
  | { type: "terminal"; status: "completed" | "failed"; text?: string; reason?: string | null }
  | { type: "error"; message: string; retryable: boolean };

export function toAppEvent(env: Envelope): AppEvent | null {
  const p = payloadKind(env);
  switch (p.kind) {
    case "run_output_delta":
      return { type: "text_delta", text: p.text };
    case "run_terminal":
      return { type: "terminal", status: p.terminal === "completed" ? "completed" : "failed", text: p.text, reason: p.reason };
    case "task_lifecycle":
      return { type: "task", taskId: env.id, phase: p.phase, taskKind: p.taskKind, summary: p.summary };
    default:
      return null;
  }
}
