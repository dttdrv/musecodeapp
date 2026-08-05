import { memo, useEffect, useRef, useState } from "react";
import { ThumbsUp, ThumbsDown, Copy, Share, ChevronRight } from "lucide-react";
import { useApp, type Turn } from "../store";
import { TaskCard } from "./TaskCard";
import { ThinkingRing } from "./ThinkingRing";
import { MetaGlyph } from "./MetaGlyph";

function AssistantActions() {
  const icon = "w-7 h-7 grid place-items-center rounded-full hover-fade hover:bg-black/5 dark:hover:bg-white/10 text-secondary cursor-pointer";
  return (
    <div className="flex items-center gap-1 -ml-1">
      <button className={icon}><ThumbsUp size={14} strokeWidth={1.5} /></button>
      <button className={icon}><ThumbsDown size={14} strokeWidth={1.5} /></button>
      <button className={icon}><Copy size={14} strokeWidth={1.5} /></button>
      <button className={icon}><Share size={14} strokeWidth={1.5} /></button>
    </div>
  );
}

// Memoized: during streaming only the last Turn object changes identity,
// so completed turns skip re-render on every text_delta.
const TurnView = memo(function TurnView({ turn }: { turn: Turn }) {
  const [showThinking, setShowThinking] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <div className="max-w-[75%] rounded-[22px] bg-bubble px-4 py-[9px] text-[16px]">{turn.prompt}</div>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <MetaGlyph size={18} />
          {turn.tasks.length > 0 && (
            <button onClick={() => setShowThinking(!showThinking)}
              className="flex items-center gap-1 text-[14px] text-secondary hover-fade hover:text-primary-text cursor-pointer">
              {showThinking ? "Hide thinking" : "Show thinking"}
              <ChevronRight size={14} strokeWidth={1.5} className={showThinking ? "rotate-90 transition-transform" : "transition-transform"} />
            </button>
          )}
        </div>
        {showThinking && turn.tasks.map((t) => <TaskCard key={t.id} task={t} />)}
        {turn.text && <div className="text-[16px] leading-[27px] whitespace-pre-wrap">{turn.text}</div>}
        {turn.status === "running" && !turn.text && (
          <div className="flex items-center gap-2 text-secondary text-[14px]">
            <ThinkingRing size={16} /> Thinking…
          </div>
        )}
        {turn.status === "failed" && (
          <div className="rounded-card border border-destructive/40 px-4 py-3">
            <p className="text-destructive text-[14px] font-medium">Turn failed</p>
            {turn.stderrTail && <pre className="mono mt-2 text-[12px] text-secondary whitespace-pre-wrap">{turn.stderrTail}</pre>}
          </div>
        )}
        {turn.status === "completed" && turn.text && <AssistantActions />}
      </div>
    </div>
  );
});

export function MessageList() {
  const turns = useApp((s) => s.turns);
  const ref = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  // Auto-scroll only while the user is pinned to the bottom.
  useEffect(() => {
    const el = ref.current;
    if (el && pinned.current) el.scrollTo({ top: el.scrollHeight });
  }, [turns]);
  return (
    <div ref={ref} className="flex-1 overflow-y-auto"
      onScroll={(e) => {
        const el = e.currentTarget;
        pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      }}>
      <div className="max-w-[768px] mx-auto px-4 py-8 space-y-10">
        {turns.map((t) => <TurnView key={t.id} turn={t} />)}
      </div>
    </div>
  );
}
