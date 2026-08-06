import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { AppEvent, AppSettings, SessionSummary, OpenedSession } from "@muse/protocol";
import { api, type MuseBridge } from "./api";

export interface TurnTask {
  id: string;
  phase: string;
  summary?: string;
  taskKind?: string;
  toolName?: string;
  detail?: string;
  statusMessage?: string;
}
export interface Turn {
  id: string;
  prompt: string;
  images?: string[];
  text: string;
  tasks: TurnTask[];
  thinking?: { active: boolean; durationMs?: number };
  status: "running" | "completed" | "failed";
  stderrTail?: string;
}

export type AppView = "chat" | "skills" | "settings" | "onboarding";

export interface AppState {
  settings: AppSettings | null;
  sessions: SessionSummary[];
  projects: string[];
  activeProject: string | null; // null = all
  activeSessionId: string | null;
  view: AppView;
  turns: Turn[];
  streaming: boolean;
  account: { name?: string; email?: string; loggedIn: boolean } | null;
  _apply(e: AppEvent): void;
  send(prompt: string, images?: string[]): Promise<void>;
  newChat(): void;
  setView(v: AppView): void;
  openSession(sessionId: string): Promise<void>;
  deleteSession(sessionId: string): Promise<void>;
  loadSettings(): Promise<void>;
  saveSettings(s: AppSettings): Promise<void>;
  refreshSessions(): Promise<void>;
  loadProjects(): Promise<void>;
  selectProject(path: string | null): Promise<void>;
  addProjectFromPicker(): Promise<void>;
  removeProject(path: string): Promise<void>;
  refreshAccount(): Promise<void>;
  logout(): Promise<void>;
}

export function createAppStore(bridge: MuseBridge) {
  let offEvent: (() => void) | null = null;
  let offExit: (() => void) | null = null;

  const store = createStore<AppState>((set, get) => ({
    settings: null,
    sessions: [],
    projects: [],
    activeProject: null,
    activeSessionId: null,
    view: "chat" as AppView,
    turns: [],
    streaming: false,
    account: null,

    _apply(e: AppEvent) {
      set((s) => {
        if (s.turns.length === 0) return s;
        const turns = [...s.turns];
        const cur = { ...turns[turns.length - 1] };
        if (e.type === "text_delta") {
          cur.text += e.text;
        } else if (e.type === "task") {
          const tasks = [...cur.tasks];
          const i = tasks.findIndex((t) => t.id === e.taskId);
          const next = {
            id: e.taskId, phase: e.phase, summary: e.summary, taskKind: e.taskKind,
            toolName: e.toolName, detail: e.detail, statusMessage: e.statusMessage,
          };
          if (i >= 0) {
            const merged = { ...tasks[i], ...next };
            // Don't let later sparse events erase enriched fields.
            if (!next.summary) merged.summary = tasks[i].summary;
            if (!next.detail) merged.detail = tasks[i].detail;
            if (!next.statusMessage) merged.statusMessage = tasks[i].statusMessage;
            tasks[i] = merged;
          } else tasks.push(next);
          cur.tasks = tasks;
        } else if (e.type === "thinking") {
          cur.thinking = { active: e.active, durationMs: e.durationMs ?? (e.active ? undefined : cur.thinking?.durationMs) };
        } else if (e.type === "terminal") {
          cur.status = e.status;
          if (e.text && !cur.text) cur.text = e.text;
        } else if (e.type === "error") {
          cur.status = "failed";
          cur.stderrTail = e.message;
        }
        turns[turns.length - 1] = cur;
        return { turns, streaming: e.type === "terminal" || e.type === "error" ? false : s.streaming };
      });
    },

    async send(prompt: string, images?: string[]) {
      const s = get();
      if (s.streaming || !s.settings) return;
      set({
        streaming: true,
        turns: [...s.turns, { id: crypto.randomUUID(), prompt, images, text: "", tasks: [], status: "running" }],
      });
      offEvent?.(); offExit?.();
      offEvent = bridge.onEvent((e) => get()._apply(e));
      offExit = bridge.onExit(({ code, stderrTail }) => {
        if (code !== 0) {
          set((st) => {
            if (st.turns.length === 0) return st;
            const turns = [...st.turns];
            const cur = { ...turns[turns.length - 1] };
            if (cur.status === "running") cur.status = "failed";
            cur.stderrTail = stderrTail;
            turns[turns.length - 1] = cur;
            return { turns, streaming: false };
          });
        }
        // Pick up the CLI-written session (title, workspace) in the sidebar.
        void get().refreshSessions();
      });
      try {
        const { sessionId } = await bridge.startTurn({
          prompt,
          workspace: s.settings.workspace,
          provider: s.settings.provider,
          model: s.settings.model,
          sessionId: s.activeSessionId ?? undefined,
          images: images?.length ? images : undefined,
          trusted: false,
        });
        if (!get().activeSessionId) set({ activeSessionId: sessionId });
      } catch (e: any) {
        get()._apply({ type: "error", message: e?.message ?? String(e), retryable: true });
      }
    },

    newChat() { set({ activeSessionId: null, turns: [], view: "chat" }); },
    setView(v: AppView) { set({ view: v }); },
    async openSession(sessionId: string) {
      const opened: OpenedSession = await bridge.openSession(sessionId);
      set({
        activeSessionId: sessionId,
        view: "chat",
        turns: opened.turns.map((t) => ({
          id: crypto.randomUUID(), prompt: t.prompt, text: t.text, tasks: [], status: "completed" as const,
        })),
      });
    },
    async deleteSession(sessionId: string) {
      await bridge.deleteSession(sessionId);
      if (get().activeSessionId === sessionId) set({ activeSessionId: null, turns: [] });
      await get().refreshSessions();
    },
    async loadSettings() {
      const settings = await bridge.getSettings();
      // Existing Meta credentials (CLI login or API key) mean no onboarding.
      let onboarded = settings.onboarded === true;
      if (!onboarded) {
        try { onboarded = (await bridge.authStatus()).loggedIn; } catch { /* offline */ }
        if (onboarded) {
          settings.onboarded = true;
          void bridge.setSettings(settings);
        }
      }
      set((s) => ({ settings, view: onboarded ? (s.view === "onboarding" ? "chat" : s.view) : "onboarding" }));
    },
    async saveSettings(s: AppSettings) { await bridge.setSettings(s); set({ settings: s }); },
    async refreshSessions() { set({ sessions: await bridge.listSessions() }); },
    async loadProjects() { set({ projects: await bridge.listProjects() }); },
    async selectProject(path: string | null) {
      set({ activeProject: path });
      const s = get().settings;
      if (path && s && s.workspace !== path) await get().saveSettings({ ...s, workspace: path });
    },
    async addProjectFromPicker() {
      const path = await bridge.pickFolder();
      if (!path) return;
      await bridge.addProject(path);
      await get().loadProjects();
      await get().selectProject(path);
    },
    async removeProject(path: string) {
      await bridge.removeProject(path);
      if (get().activeProject === path) set({ activeProject: null });
      await get().loadProjects();
    },
    async refreshAccount() {
      try { set({ account: await bridge.authStatus() }); } catch { set({ account: null }); }
    },
    async logout() {
      await bridge.authLogout().catch(() => {});
      const s = get().settings;
      if (s) await get().saveSettings({ ...s, onboarded: false });
      set({ account: null, activeSessionId: null, turns: [], view: "onboarding" });
    },
  }));

  return store;
}

export const appStore = createAppStore(api);
export function useApp<T>(sel: (s: AppState) => T): T {
  return useStore(appStore, sel);
}
