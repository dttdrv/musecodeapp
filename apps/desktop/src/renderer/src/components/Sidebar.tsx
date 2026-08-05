import { SquarePen, Search, Bell, Settings, FolderOpen } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { useApp } from "../store";
import { MetaGlyph } from "./MetaGlyph";
import { clsx } from "./ui/clsx";

function NavRow({ icon, label, shortcut, active, onClick }: {
  icon: ReactNode; label: string; shortcut?: string; active?: boolean; onClick?: () => void;
}) {
  return (
    <button onClick={onClick}
      className={clsx("w-full flex items-center gap-3 h-9 px-3 rounded-[10px] text-[14px] hover-fade cursor-pointer",
        active ? "bg-selected" : "hover:bg-black/5 dark:hover:bg-white/5")}>
      <span className="text-secondary">{icon}</span>
      <span className="truncate">{label}</span>
      {shortcut && <span className="ml-auto text-[12px] text-secondary">{shortcut}</span>}
    </button>
  );
}

export function Sidebar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const sessions = useApp((s) => s.sessions);
  const projects = useApp((s) => s.projects);
  const activeProject = useApp((s) => s.activeProject);
  const activeId = useApp((s) => s.activeSessionId);
  const newChat = useApp((s) => s.newChat);
  const loadProjects = useApp((s) => s.loadProjects);
  const selectProject = useApp((s) => s.selectProject);

  useEffect(() => { void loadProjects(); }, [loadProjects]);

  const visible = activeProject ? sessions.filter((s) => s.workspaceRoot === activeProject) : sessions;
  const basename = (p: string) => p.replace(/\/+$/, "").split("/").pop() ?? p;

  return (
    <aside className="w-[280px] shrink-0 h-full flex flex-col">
      <div className="h-[52px] shrink-0 flex items-center pl-[84px]" style={{ WebkitAppRegion: "drag" } as any}>
        <MetaGlyph size={22} />
      </div>
      <nav className="px-2 space-y-0.5">
        <NavRow icon={<SquarePen size={17} strokeWidth={1.5} />} label="New chat" shortcut="⇧⌘O" onClick={newChat} />
        <NavRow icon={<Search size={17} strokeWidth={1.5} />} label="Search" shortcut="⌘K" />
      </nav>
      {projects.length > 0 && (
        <>
          <div className="mt-5 px-4 pb-1 flex items-center justify-between">
            <span className="text-[12px] text-secondary">Projects</span>
          </div>
          <nav className="px-2 space-y-0.5 max-h-[160px] overflow-y-auto">
            <NavRow icon={<FolderOpen size={16} strokeWidth={1.5} />} label="All projects"
              active={activeProject === null} onClick={() => void selectProject(null)} />
            {projects.map((p) => (
              <NavRow key={p} icon={<FolderOpen size={16} strokeWidth={1.5} />} label={basename(p)}
                active={activeProject === p} onClick={() => void selectProject(p)} />
            ))}
          </nav>
        </>
      )}
      <div className="mt-5 px-4 pb-1 flex items-center justify-between">
        <span className="text-[12px] text-secondary">History</span>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 space-y-0.5">
        {visible.map((s) => (
          <button key={s.sessionId}
            className={clsx("w-full text-left h-8 px-3 rounded-[10px] text-[14px] hover-fade flex items-center cursor-pointer",
              s.sessionId === activeId ? "bg-selected" : "hover:bg-black/5 dark:hover:bg-white/5")}>
            <span className="truncate">{s.title}</span>
          </button>
        ))}
        {visible.length === 0 && (
          <p className="px-3 py-1 text-[13px] text-secondary">No sessions yet.</p>
        )}
      </nav>
      <div className="p-2 flex items-center gap-2">
        <button className="flex items-center gap-2 h-10 px-2 rounded-[10px] hover-fade hover:bg-black/5 dark:hover:bg-white/5 flex-1 min-w-0 cursor-pointer">
          <span className="w-7 h-7 rounded-full meta-ring grid place-items-center text-[11px] font-semibold text-white shrink-0">D</span>
          <span className="text-[14px] truncate">dttdrv</span>
        </button>
        <button className="w-8 h-8 grid place-items-center rounded-full hover-fade hover:bg-black/5 dark:hover:bg-white/10 text-secondary cursor-pointer">
          <Bell size={16} strokeWidth={1.5} />
        </button>
        <button onClick={onOpenSettings}
          className="w-8 h-8 grid place-items-center rounded-full hover-fade hover:bg-black/5 dark:hover:bg-white/10 text-secondary cursor-pointer">
          <Settings size={16} strokeWidth={1.5} />
        </button>
      </div>
    </aside>
  );
}
