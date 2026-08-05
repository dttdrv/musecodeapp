import { ThinkingRing } from "./ThinkingRing";
import { useApp } from "../store";

const SUGGESTIONS = [
  "Explain this codebase to me",
  "Find and fix a flaky test",
  "Refactor the largest file into modules",
  "Write a release checklist",
];

export function EmptyState() {
  const send = useApp((s) => s.send);
  return (
    <div className="flex-1 grid place-items-center">
      <div className="text-center space-y-6 max-w-md px-4">
        <div className="flex justify-center"><ThinkingRing size={56} /></div>
        <h1 className="text-2xl font-semibold tracking-tight">What are we building today?</h1>
        <div className="flex flex-wrap justify-center gap-2">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => void send(s)}
              className="rounded-chip border border-divider px-3 py-1.5 text-[13px] hover-fade hover:bg-fill press cursor-pointer">
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
