import { Check, X, Wrench } from "lucide-react";
import { ThinkingRing } from "./ThinkingRing";
import type { TurnTask } from "../store";

// Raw CLI phases (proposed/accepted/scheduled/side_effect_intent/…) are mapped
// to three visual states: running, done, failed.
export function TaskCard({ task }: { task: TurnTask }) {
  const failed = task.phase === "failed";
  const done = task.phase === "completed" || task.phase === "accepted";
  return (
    <div className="flex items-center gap-2.5 px-3 py-2 rounded-[12px] bg-black/5 dark:bg-white/5 my-1">
      {failed
        ? <X size={14} strokeWidth={2} className="text-destructive shrink-0" />
        : done
          ? <Check size={14} strokeWidth={2} className="text-success shrink-0" />
          : <ThinkingRing size={14} />}
      <Wrench size={13} strokeWidth={1.5} className="text-secondary shrink-0" />
      <span className="text-[13px] truncate">{task.summary ?? task.taskKind ?? "tool call"}</span>
      {failed && <span className="ml-auto text-[12px] text-destructive shrink-0">failed</span>}
    </div>
  );
}
