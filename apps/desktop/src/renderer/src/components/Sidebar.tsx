import { Plus, Settings } from "lucide-react";
import { useApp } from "../store";
import { Button } from "./ui/Button";
import { ThinkingRing } from "./ThinkingRing";

export function Sidebar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const sessions = useApp((s) => s.sessions);
  const activeId = useApp((s) => s.activeSessionId);
  const newChat = useApp((s) => s.newChat);
  return (
    <aside className="w-[280px] shrink-0 h-full flex flex-col border-r border-divider bg-surface">
      <div className="h-[52px] shrink-0 flex items-center gap-2 px-4" style={{ WebkitAppRegion: "drag" } as any}>
        <span className="ml-16" />
        <ThinkingRing size={18} />
        <span className="font-semibold text-[15px]">Muse Code</span>
        <span className="text-[11px] text-secondary font-medium">BETA</span>
      </div>
      <div className="px-3 pb-3">
        <Button className="w-full" onClick={newChat}>
          <Plus size={16} strokeWidth={1.5} /> New chat
        </Button>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 space-y-0.5">
        {sessions.map((s) => (
          <button key={s.sessionId}
            className={`w-full text-left min-h-[44px] px-3 rounded-card hover-fade flex items-center cursor-pointer
              ${s.sessionId === activeId ? "bg-selected text-link" : "hover:bg-fill"}`}>
            <span className="truncate text-[13px]">{s.title}</span>
          </button>
        ))}
        {sessions.length === 0 && (
          <p className="px-3 py-2 text-[13px] text-secondary">No sessions yet.</p>
        )}
      </nav>
      <div className="p-3 border-t border-divider">
        <Button variant="ghost" className="w-full justify-start" onClick={onOpenSettings}>
          <Settings size={16} strokeWidth={1.5} /> Settings
        </Button>
      </div>
    </aside>
  );
}
