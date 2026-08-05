import { useEffect, useRef } from "react";
import { useApp, type Turn } from "../store";
import { TaskCard } from "./TaskCard";
import { ThinkingRing } from "./ThinkingRing";

function TurnView({ turn }: { turn: Turn }) {
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <div className="max-w-[75%] rounded-card bg-fill px-4 py-2.5 text-[15px]">{turn.prompt}</div>
      </div>
      <div className="space-y-2">
        {turn.tasks.map((t) => <TaskCard key={t.id} task={t} />)}
        {turn.text && <div className="text-[15px] whitespace-pre-wrap leading-[1.5]">{turn.text}</div>}
        {turn.status === "running" && !turn.text && (
          <div className="flex items-center gap-2 text-secondary text-[13px]">
            <ThinkingRing /> Thinking…
          </div>
        )}
        {turn.status === "failed" && (
          <div className="rounded-card border border-destructive/40 bg-[#FFF0F2] dark:bg-transparent px-4 py-3">
            <p className="text-destructive text-[13px] font-medium">Turn failed</p>
            {turn.stderrTail && <pre className="mono mt-2 text-[12px] text-secondary whitespace-pre-wrap">{turn.stderrTail}</pre>}
          </div>
        )}
      </div>
    </div>
  );
}

export function MessageList() {
  const turns = useApp((s) => s.turns);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollTo({ top: ref.current.scrollHeight }); }, [turns]);
  return (
    <div ref={ref} className="flex-1 overflow-y-auto">
      <div className="max-w-[768px] mx-auto px-4 py-8 space-y-8">
        {turns.map((t) => <TurnView key={t.id} turn={t} />)}
      </div>
    </div>
  );
}
