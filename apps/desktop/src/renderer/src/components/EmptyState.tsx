import { Code2, Bug, GitBranch, FileStack } from "lucide-react";
import type { ReactNode } from "react";
import { useApp } from "../store";

const SUGGESTIONS = [
  { icon: Code2, label: "Explain this codebase to me" },
  { icon: Bug, label: "Find and fix a flaky test" },
  { icon: GitBranch, label: "Refactor the largest file into modules" },
  { icon: FileStack, label: "Write a release checklist" },
];

export function EmptyState({ composer }: { composer: ReactNode }) {
  const send = useApp((s) => s.send);
  return (
    <div className="flex-1 grid place-items-center overflow-y-auto">
      <div className="w-full max-w-[768px] px-4 space-y-6 py-8">
        <h1 className="text-[30px] font-normal text-center">What can I do for you?</h1>
        {composer}
        <div className="grid grid-cols-2 gap-x-8 gap-y-5 pt-4">
          {SUGGESTIONS.map((s) => (
            <button key={s.label} onClick={() => void send(s.label)}
              className="flex items-center gap-4 text-left press cursor-pointer group">
              <span className="w-11 h-11 rounded-[14px] bg-purple-tile grid place-items-center shrink-0">
                <s.icon size={20} strokeWidth={1.5} className="text-purple" />
              </span>
              <span className="text-[16px] group-hover:text-link transition-colors duration-100">{s.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
