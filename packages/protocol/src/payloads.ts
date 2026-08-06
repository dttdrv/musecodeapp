import type { Envelope } from "./envelope.js";

export type Payload =
  | { kind: "task_lifecycle"; phase: string; taskId: string; taskKind?: string; event?: Record<string, any> }
  | { kind: "run_output_delta"; text: string }
  | { kind: "run_terminal"; terminal: string; text?: string; reason?: string | null }
  | { kind: "unknown" };

export function payloadKind(env: Envelope): Payload {
  const p = env.payload as any;
  switch (env.payload_type) {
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
