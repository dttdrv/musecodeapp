import { SquarePen, Search, Bell, Settings, ChevronRight, Plug, Sparkles, Trash2, FolderGit2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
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

function SessionRow({ sessionId, title }: { sessionId: string; title: string }) {
  const activeId = useApp((s) => s.activeSessionId);
  const openSession = useApp((s) => s.openSession);
  const deleteSession = useApp((s) => s.deleteSession);
  return (
    <div className={clsx("group relative rounded-[10px] hover-fade",
      sessionId === activeId ? "bg-selected" : "hover:bg-black/5 dark:hover:bg-white/5")}>
      <button onClick={() => void openSession(sessionId)}
        className="w-full text-left h-8 pl-7 pr-8 text-[14px] flex items-center cursor-pointer">
        <span className="truncate">{title}</span>
      </button>
      <button
        onClick={() => { if (confirm("Delete this session?")) void deleteSession(sessionId); }}
        title="Delete session"
        className="absolute right-1 top-1 w-6 h-6 grid place-items-center rounded-[8px] text-secondary
          opacity-0 group-hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 hover:text-destructive cursor-pointer">
        <Trash2 size={13} strokeWidth={1.5} />
      </button>
    </div>
  );
}

function ProjectGroup({ path, expanded, onToggle }: { path: string; expanded: boolean; onToggle: () => void }) {
  const sessions = useApp((s) => s.sessions);
  const selectProject = useApp((s) => s.selectProject);
  const activeProject = useApp((s) => s.activeProject);
  const mine = sessions.filter((s) => s.workspaceRoot === path);
  const basename = path.replace(/\/+$/, "").split("/").pop() ?? path;
  return (
    <div>
      <div className={clsx("group relative rounded-[10px] hover-fade",
        activeProject === path ? "bg-selected" : "hover:bg-black/5 dark:hover:bg-white/5")}>
        <button onClick={() => { onToggle(); void selectProject(path); }}
          className="w-full flex items-center gap-2 h-9 px-3 text-[14px] cursor-pointer">
          <ChevronRight size={14} strokeWidth={1.5}
            className={clsx("text-secondary transition-transform", expanded && "rotate-90")} />
          <FolderGit2 size={15} strokeWidth={1.5} className="text-secondary" />
          <span className="truncate font-medium">{basename}</span>
        </button>
      </div>
      {expanded && (
        <div className="space-y-0.5">
          {mine.map((s) => <SessionRow key={s.sessionId} sessionId={s.sessionId} title={s.title} />)}
          {mine.length === 0 && <p className="pl-7 py-1 text-[12px] text-secondary">No threads yet.</p>}
        </div>
      )}
    </div>
  );
}

export function Sidebar() {
  const sessions = useApp((s) => s.sessions);
  const projects = useApp((s) => s.projects);
  const view = useApp((s) => s.view);
  const newChat = useApp((s) => s.newChat);
  const setView = useApp((s) => s.setView);
  const loadProjects = useApp((s) => s.loadProjects);

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  useEffect(() => { void loadProjects(); }, [loadProjects]);
  // Expand the active project by default once projects load.
  useEffect(() => {
    if (projects.length > 0 && Object.keys(expanded).length === 0) {
      setExpanded({ [projects[0]]: true });
    }
  }, [projects]); // eslint-disable-line react-hooks/exhaustive-deps

  const grouped = new Set(projects);
  const ungrouped = sessions.filter((s) => !s.workspaceRoot || !grouped.has(s.workspaceRoot));

  return (
    <aside className="w-[280px] shrink-0 h-full flex flex-col">
      <div className="h-[52px] shrink-0 flex items-center pl-[84px]" style={{ WebkitAppRegion: "drag" } as any}>
        <MetaGlyph size={22} />
      </div>
      <nav className="px-2 space-y-0.5">
        <NavRow icon={<SquarePen size={17} strokeWidth={1.5} />} label="New chat" shortcut="⇧⌘O"
          active={view === "chat"} onClick={newChat} />
        <NavRow icon={<Search size={17} strokeWidth={1.5} />} label="Search" shortcut="⌘K" />
        <NavRow icon={<Plug size={17} strokeWidth={1.5} />} label="MCP servers"
          active={view === "mcp"} onClick={() => setView("mcp")} />
        <NavRow icon={<Sparkles size={17} strokeWidth={1.5} />} label="Skills"
          active={view === "skills"} onClick={() => setView("skills")} />
      </nav>

      <div className="flex-1 overflow-y-auto mt-5 px-2 space-y-0.5 pb-2">
        {projects.length > 0 && <p className="px-2 pb-1 text-[12px] text-secondary">Projects</p>}
        {projects.map((p) => (
          <ProjectGroup key={p} path={p} expanded={!!expanded[p]}
            onToggle={() => setExpanded((e) => ({ ...e, [p]: !e[p] }))} />
        ))}
        {ungrouped.length > 0 && (
          <>
            <p className="px-2 pt-4 pb-1 text-[12px] text-secondary">History</p>
            {ungrouped.map((s) => <SessionRow key={s.sessionId} sessionId={s.sessionId} title={s.title} />)}
          </>
        )}
        {projects.length === 0 && ungrouped.length === 0 && (
          <p className="px-3 py-1 text-[13px] text-secondary">No sessions yet.</p>
        )}
      </div>

      <div className="p-2 flex items-center gap-2 border-t border-divider">
        <button className="flex items-center gap-2 h-10 px-2 rounded-[10px] hover-fade hover:bg-black/5 dark:hover:bg-white/5 flex-1 min-w-0 cursor-pointer">
          <span className="w-7 h-7 rounded-full bg-fill grid place-items-center text-[11px] font-semibold shrink-0">D</span>
          <span className="text-[14px] truncate">dttdrv</span>
        </button>
        <button className="w-8 h-8 grid place-items-center rounded-full hover-fade hover:bg-black/5 dark:hover:bg-white/10 text-secondary cursor-pointer"
          title="Notifications">
          <Bell size={16} strokeWidth={1.5} />
        </button>
        <button onClick={() => setView("settings")}
          title="Settings"
          className={clsx("w-8 h-8 grid place-items-center rounded-full hover-fade cursor-pointer",
            view === "settings" ? "bg-selected text-primary-text" : "hover:bg-black/5 dark:hover:bg-white/10 text-secondary")}>
          <Settings size={16} strokeWidth={1.5} />
        </button>
      </div>
    </aside>
  );
}
