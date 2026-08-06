import { useState } from "react";
import {
  Check, ChevronRight, FilePen, FileSearch, Globe, Loader2, Terminal, Wrench, X,
} from "lucide-react";
import type { TurnTask } from "../store";

const TOOL_ICONS: Record<string, typeof Wrench> = {
  bash: Terminal,
  shell: Terminal,
  web_search: Globe,
  web_fetch: Globe,
  read_file: FileSearch,
  search: FileSearch,
  edit_file: FilePen,
  write_file: FilePen,
};

export function TaskCard({ task }: { task: TurnTask }) {
  const [open, setOpen] = useState(false);
  const failed = task.phase === "failed";
  const done = task.phase === "completed";
  const Icon = TOOL_ICONS[task.toolName ?? ""] ?? Wrench;
  return (
    <div className="rounded-[12px] bg-black/5 dark:bg-white/5 my-1">
      <button
        onClick={() => task.detail && setOpen((o) => !o)}
        className={`w-full flex items-center gap-2.5 px-3 py-2 text-left ${task.detail ? "cursor-pointer" : "cursor-default"}`}>
        {failed
          ? <X size={14} strokeWidth={2} className="text-destructive shrink-0" />
          : done
            ? <Check size={14} strokeWidth={2} className="text-success shrink-0" />
            : <Loader2 size={14} strokeWidth={2} className="text-secondary shrink-0 animate-spin" />}
        <Icon size={13} strokeWidth={1.5} className="text-secondary shrink-0" />
        <span className="text-[13px] truncate">{task.summary ?? task.toolName ?? "tool call"}</span>
        {failed && <span className="ml-auto text-[12px] text-destructive shrink-0">failed</span>}
        {task.detail && (
          <ChevronRight size={13} strokeWidth={1.5}
            className={`ml-auto text-secondary shrink-0 transition-transform ${open ? "rotate-90" : ""} ${failed ? "hidden" : ""}`} />
        )}
      </button>
      {!done && !failed && task.statusMessage && (
        <div className="px-3 pb-2 -mt-0.5 pl-[52px] text-[12px] text-secondary truncate">{task.statusMessage}</div>
      )}
      {open && task.detail && (
        <pre className="mx-3 mb-2 max-h-48 overflow-y-auto rounded-[8px] bg-black/10 dark:bg-black/30 p-2 mono text-[11px] leading-[16px] text-secondary whitespace-pre-wrap">{task.detail}</pre>
      )}
    </div>
  );
}
