import { SquarePen, Settings, ChevronRight, Sparkles, Trash2, FolderGit2, Plus, X, ArrowUpRight, LogOut } from "lucide-react";
import { useEffect, useState, type ReactNode, type MouseEvent as ReactMouseEvent } from "react";
import { useApp, appStore } from "../store";
import { Popover } from "./ui/Popover";
import { api } from "../api";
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
  const removeProject = useApp((s) => s.removeProject);
  const activeProject = useApp((s) => s.activeProject);
  const mine = sessions.filter((s) => s.workspaceRoot === path);
  const basename = path.replace(/\/+$/, "").split("/").pop() ?? path;
  return (
    <div>
      <div className={clsx("group relative rounded-[10px] hover-fade",
        activeProject === path ? "bg-selected" : "hover:bg-black/5 dark:hover:bg-white/5")}>
        <button onClick={() => { onToggle(); void selectProject(path); }}
          className="w-full flex items-center gap-2 h-9 px-3 pr-8 text-[14px] cursor-pointer">
          <ChevronRight size={14} strokeWidth={1.5}
            className={clsx("text-secondary transition-transform", expanded && "rotate-90")} />
          <FolderGit2 size={15} strokeWidth={1.5} className="text-secondary" />
          <span className="truncate font-medium">{basename}</span>
        </button>
        <button
          onClick={() => { if (confirm(`Remove ${basename} from projects? Sessions are kept.`)) void removeProject(path); }}
          title="Remove project"
          className="absolute right-1 top-1.5 w-6 h-6 grid place-items-center rounded-[8px] text-secondary
            opacity-0 group-hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 hover:text-destructive cursor-pointer">
          <X size={13} strokeWidth={1.5} />
        </button>
      </div>
      {expanded && (
        <div className="space-y-1 mt-0.5">
          {mine.map((s) => <SessionRow key={s.sessionId} sessionId={s.sessionId} title={s.title} />)}
          {mine.length === 0 && <p className="pl-7 py-1 text-[12px] text-secondary">No threads yet.</p>}
        </div>
      )}
    </div>
  );
}

function AccountMenu() {
  const account = useApp((s) => s.account);
  const settings = useApp((s) => s.settings);
  const logout = useApp((s) => s.logout);
  const name = account?.name ?? settings?.accountLabel ?? "Local account";
  const initial = (name.trim()[0] ?? "M").toUpperCase();
  const item = "w-full flex items-center gap-2.5 px-3 h-10 rounded-[10px] text-[14px] hover-fade hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer";
  return (
    <Popover align="start" trigger={
      <button className="flex items-center gap-2 h-10 px-2 rounded-[10px] hover-fade hover:bg-black/5 dark:hover:bg-white/5 flex-1 min-w-0 cursor-pointer">
        <span className="w-7 h-7 rounded-full bg-fill grid place-items-center text-[11px] font-semibold shrink-0">{initial}</span>
        <span className="text-[14px] truncate">{name}</span>
      </button>
    }>
      <div className="px-3 pt-2.5 pb-1.5">
        <div className="text-[14px] font-medium truncate">{name}</div>
        {account?.email && <div className="text-[12px] text-secondary truncate">{account.email}</div>}
      </div>
      <button className={item} onClick={() => void api.openExternal("https://dev.meta.ai/settings")}>
        Account <ArrowUpRight size={14} strokeWidth={1.5} className="ml-auto text-secondary" />
      </button>
      <button className={item} onClick={() => void logout()}>
        <LogOut size={14} strokeWidth={1.5} className="text-secondary" /> Log out
      </button>
    </Popover>
  );
}

export function Sidebar() {
  const sessions = useApp((s) => s.sessions);
  const projects = useApp((s) => s.projects);
  const view = useApp((s) => s.view);
  const newChat = useApp((s) => s.newChat);
  const setView = useApp((s) => s.setView);
  const loadProjects = useApp((s) => s.loadProjects);
  const addProjectFromPicker = useApp((s) => s.addProjectFromPicker);

  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  const [width, setWidth] = useState(() => appStore.getState().settings?.sidebarWidth ?? 280);
  // Adopt the persisted width once settings load (async at startup).
  useEffect(() => {
    if (settings?.sidebarWidth) setWidth((w: number) => (w === 280 ? settings.sidebarWidth! : w));
  }, [settings?.sidebarWidth]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void loadProjects(); }, [loadProjects]);
  // Expand the active project by default once projects load.
  useEffect(() => {
    if (projects.length > 0 && Object.keys(expanded).length === 0) {
      setExpanded({ [projects[0]]: true });
    }
  }, [projects]); // eslint-disable-line react-hooks/exhaustive-deps

  // Codex-style horizontal resize: drag the sidebar's right edge.
  function startResize(e: ReactMouseEvent): void {
    e.preventDefault();
    const startX = e.clientX;
    const startW = width;
    let w = startW;
    document.body.style.userSelect = "none";
    const move = (ev: MouseEvent) => { w = Math.min(480, Math.max(220, startW + ev.clientX - startX)); setWidth(w); };
    const up = () => {
      document.body.style.userSelect = "";
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      const s = appStore.getState().settings;
      if (s && w !== startW) void saveSettings({ ...s, sidebarWidth: w });
    };
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  }

  const grouped = new Set(projects);
  const ungrouped = sessions.filter((s) => !s.workspaceRoot || !grouped.has(s.workspaceRoot));

  return (
    <aside style={{ width }} className="relative shrink-0 h-full flex flex-col bg-sidebar border-r border-divider">
      <div className="h-[52px] shrink-0" style={{ WebkitAppRegion: "drag" } as any} />
      <nav className="px-2 space-y-0.5">
        <NavRow icon={<SquarePen size={17} strokeWidth={1.5} />} label="New chat" shortcut="⇧⌘O"
          active={view === "chat"} onClick={newChat} />
        <NavRow icon={<Sparkles size={17} strokeWidth={1.5} />} label="Skills"
          active={view === "skills"} onClick={() => setView("skills")} />
      </nav>

      <div className="flex-1 overflow-y-auto mt-5 px-2 space-y-1 pb-2">
        <div className="flex items-center px-2 pb-1">
          <p className="text-[12px] text-secondary flex-1">Projects</p>
          <button onClick={() => void addProjectFromPicker()} title="Add project folder"
            className="w-6 h-6 grid place-items-center rounded-[8px] text-secondary hover-fade hover:bg-black/5 dark:hover:bg-white/10 hover:text-primary-text cursor-pointer">
            <Plus size={14} strokeWidth={1.5} />
          </button>
        </div>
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

      <div className="p-2 flex items-center gap-2">
        <AccountMenu />
        <button onClick={() => setView("settings")}
          title="Settings"
          className={clsx("w-8 h-8 grid place-items-center rounded-full hover-fade cursor-pointer",
            view === "settings" ? "bg-selected text-primary-text" : "hover:bg-black/5 dark:hover:bg-white/10 text-secondary")}>
          <Settings size={16} strokeWidth={1.5} />
        </button>
      </div>
      <div onMouseDown={startResize} style={{ WebkitAppRegion: "no-drag" } as any}
        className="absolute top-0 -right-[3px] bottom-0 w-[7px] cursor-col-resize z-10" />
    </aside>
  );
}
