import { Wrench } from "lucide-react";
import type { TurnTask } from "../store";

export function TaskCard({ task }: { task: TurnTask }) {
  const done = task.phase === "completed";
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-[12px] bg-black/5 dark:bg-white/5 my-1">
      <Wrench size={14} strokeWidth={1.5} className="text-secondary shrink-0" />
      <span className="text-[13px] truncate">{task.taskKind ?? "task"}</span>
      <span className={`ml-auto text-[12px] shrink-0 ${done ? "text-success" : "text-secondary"}`}>{task.phase}</span>
      {task.summary && <span className="text-[12px] text-secondary truncate max-w-[40%]">{task.summary}</span>}
    </div>
  );
}
