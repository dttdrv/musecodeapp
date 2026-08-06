import { memo, useEffect, useRef, useState } from "react";
import { Copy, Check, ChevronRight } from "lucide-react";
import { useApp, type Turn } from "../store";
import { TaskCard } from "./TaskCard";
import { Markdown } from "./Markdown";

function AssistantActions({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-1 -ml-1">
      <button
        onClick={() => {
          void navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        }}
        className="w-7 h-7 grid place-items-center rounded-full hover-fade hover:bg-black/5 dark:hover:bg-white/10 text-secondary cursor-pointer">
        {copied ? <Check size={14} strokeWidth={1.5} /> : <Copy size={14} strokeWidth={1.5} />}
      </button>
    </div>
  );
}

// Memoized: during streaming only the last Turn object changes identity,
// so completed turns skip re-render on every text_delta.
const TurnView = memo(function TurnView({ turn }: { turn: Turn }) {
  // Activity expands live while running, collapses on completion;
  // once the user toggles, their choice sticks.
  const [userToggled, setUserToggled] = useState<boolean | null>(null);
  const running = turn.status === "running";
  const expanded = userToggled ?? running;
  const showTasks = turn.tasks.length > 0 && expanded;
  return (
    <div className="space-y-4 pop-in">
      <div className="flex justify-end">
        <div className="max-w-[75%] rounded-[22px] bg-bubble px-4 py-[9px] text-[16px]">
          {turn.images && turn.images.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-1.5">
              {turn.images.map((p) => (
                <span key={p} className="mono text-[11px] rounded-full bg-black/5 dark:bg-white/10 px-2.5 py-1">
                  {p.split("/").pop()}
                </span>
              ))}
            </div>
          )}
          {turn.prompt}
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full bg-accent shrink-0 ${running ? "dot-pulse" : "opacity-30"}`} />
          {turn.thinking?.active && (
            <span className="meta-status meta-status-live">Thinking…</span>
          )}
          {!turn.thinking?.active && turn.thinking?.durationMs != null && (
            <span className="meta-status">
              Thought for {Math.max(1, Math.round(turn.thinking.durationMs / 1000))}s
            </span>
          )}
          {turn.tasks.length > 0 && !running && (
            <button onClick={() => setUserToggled(!expanded)}
              className="meta-status flex items-center gap-1 hover-fade hover:text-primary-text cursor-pointer">
              {expanded ? "Hide activity" : `Show activity (${turn.tasks.length})`}
              <ChevronRight size={12} strokeWidth={1.5} className={expanded ? "rotate-90 transition-transform" : "transition-transform"} />
            </button>
          )}
          {running && turn.tasks.length > 0 && !turn.thinking?.active && (
            <span className="meta-status meta-status-live">Working…</span>
          )}
        </div>
        {showTasks && turn.tasks.map((t) => <TaskCard key={t.id} task={t} />)}
        {turn.text && <Markdown text={turn.text} />}
        {running && !turn.text && turn.tasks.length === 0 && !turn.thinking && (
          <div className="flex items-center gap-2">
            <span className="meta-status meta-status-live">Thinking…</span>
          </div>
        )}
        {turn.status === "failed" && (
          <div className="rounded-card border border-destructive/40 px-4 py-3">
            <p className="text-destructive text-[14px] font-medium">Turn failed</p>
            {turn.stderrTail && <pre className="mono mt-2 text-[12px] text-secondary whitespace-pre-wrap">{turn.stderrTail}</pre>}
          </div>
        )}
        {turn.status === "completed" && turn.text && <AssistantActions text={turn.text} />}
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
