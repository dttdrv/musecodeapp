import type { Envelope } from "./envelope.js";

export type Payload =
  | { kind: "command_accepted"; commandId: string }
  | { kind: "session_run_linked"; runId: string }
  | { kind: "turn_input_user"; prompt: string }
  | { kind: "run_started"; prompt: string }
  | { kind: "task_lifecycle"; phase: string; taskId: string; taskKind?: string; event?: Record<string, any> }
  | { kind: "run_output_delta"; text: string }
  | { kind: "run_terminal"; terminal: string; text?: string; reason?: string | null }
  | { kind: "unknown" };

export function payloadKind(env: Envelope): Payload {
  const p = env.payload as any;
  switch (env.payload_type) {
    case "runtime.command.accepted":
      return { kind: "command_accepted", commandId: String(p?.command_id ?? "") };
    case "session.run.linked":
      return { kind: "session_run_linked", runId: String(p?.run_stream?.id ?? "") };
    case "turn.input.user":
      return { kind: "turn_input_user", prompt: String(p?.prompt ?? "") };
    case "run.lifecycle.started":
      return { kind: "run_started", prompt: String(p?.prompt ?? "") };
    case "run.output.delta":
      return { kind: "run_output_delta", text: String(p?.text ?? "") };
    case "run.terminal.completed":
    case "run.terminal.failed":
      return { kind: "run_terminal", terminal: String(p?.terminal ?? ""), text: p?.text, reason: p?.reason ?? null };
    default:
      if (env.payload_type.startsWith("task.lifecycle.")) {
        return {
          kind: "task_lifecycle",
          phase: env.payload_type.slice("task.lifecycle.".length),
          taskId: String(p?.task_id ?? p?.event?.task_id ?? ""),
          taskKind: p?.event?.task_kind ?? p?.task_kind,
          event: p?.event && typeof p.event === "object" ? p.event : undefined,
        };
      }
      return { kind: "unknown" };
  }
}
