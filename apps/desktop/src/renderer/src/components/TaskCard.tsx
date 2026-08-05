import { useState } from "react";
import { ChevronDown, ChevronRight, Wrench } from "lucide-react";
import type { TurnTask } from "../store";

export function TaskCard({ task }: { task: TurnTask }) {
  const [open, setOpen] = useState(false);
  const done = task.phase === "completed";
  return (
    <div className="rounded-card border border-divider bg-fill/50 px-3 py-2 my-1">
      <button className="flex items-center gap-2 w-full text-left cursor-pointer" onClick={() => setOpen(!open)}>
        {open ? <ChevronDown size={14} strokeWidth={1.5} /> : <ChevronRight size={14} strokeWidth={1.5} />}
        <Wrench size={14} strokeWidth={1.5} className="text-secondary" />
        <span className="text-[13px] font-medium truncate">{task.taskKind ?? "task"}</span>
        <span className={`ml-auto text-[11px] shrink-0 ${done ? "text-success" : "text-secondary"}`}>{task.phase}</span>
      </button>
      {open && task.summary && <p className="mt-2 text-[13px] text-secondary whitespace-pre-wrap">{task.summary}</p>}
    </div>
  );
}
