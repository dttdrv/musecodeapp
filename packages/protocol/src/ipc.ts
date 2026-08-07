import type { AppEvent } from "./normalize.js";

export const IPC = {
  startTurn: "session:start-turn",
  cancelTurn: "session:cancel-turn",
  event: "session:event",
  exit: "session:exit",
  listSessions: "history:list",
  sessionsOpen: "sessions:open",
  sessionsDelete: "sessions:delete",
  getSettings: "settings:get",
  setSettings: "settings:set",
  paymentGate: "settings:payment-gate",
  openExternal: "shell:open-external",
  listModels: "models:list",
  skillsList: "skills:list",
  skillsSetEnabled: "skills:set-enabled",
  projectsList: "projects:list",
  projectsAdd: "projects:add",
  projectsRemove: "projects:remove",
  dialogPickFolder: "dialog:pick-folder",
  dialogPickFiles: "dialog:pick-files",
  gitStatus: "git:status",
  authStatus: "auth:status",
  authLogin: "auth:login",
  authLoginCancel: "auth:login-cancel",
  authSetKey: "auth:set-key",
  authLogout: "auth:logout",
  channelStatus: "updates:channel-status",
  cliVersion: "updates:cli-version",
  checkCliUpdate: "updates:check-cli",
  appUpdateCheck: "updates:app-check",
} as const;

export interface StartTurnRequest {
  prompt: string;
  workspace: string;
  model?: string;
  sessionId?: string;
  images?: string[];
  trusted: boolean;
}

export type ReasoningEffort = "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "ultra";
export const REASONING_EFFORTS: ReasoningEffort[] = ["none", "minimal", "low", "medium", "high", "xhigh", "ultra"];
export type ApprovalMode = "untrusted" | "on-request" | "never";

export interface SessionSummary {
  sessionId: string;
  title: string;
  workspaceRoot: string;
  updatedAt: number;
  model?: string;
}

export type ThemeMode = "system" | "light" | "dark";

export interface AppSettings {
  model?: string;
  workspace: string;
  theme?: ThemeMode;
  sidebarWidth?: number;
  onboarded?: boolean;
  accountLabel?: string;
  projectsHidden?: string[];
  effort?: ReasoningEffort;
  approvalMode?: ApprovalMode;
  yolo?: boolean;
  projects?: string[];
  parallelToolCalls?: boolean;
  maxModelSteps?: number;
  maxToolOutputKb?: number;
  disableSandbox?: boolean;
  sandboxNetwork?: "restricted" | "enabled" | "proxy-only";
  disableWrite?: boolean;
  disableShell?: boolean;
  disableWebTools?: boolean;
  worktreeMode?: "off" | "create" | "existing";
  worktreeBase?: string;
  worktreeExisting?: string;
  legacyShellTool?: boolean;
}

export interface SkillInfo {
  id: string;
  scope: string;
  enabled: boolean;
  description: string;
  path: string;
}

export interface OpenedSession {
  sessionId: string;
  turns: Array<{ prompt: string; text: string }>;
}

export interface ChannelInfo {
  channel: string;
  version: string;
  urgency: "none" | "encouraged" | "must_download";
  notificationText: string;
  installedVersion: string;
  updateAvailable: boolean;
}

export interface ModelRow {
  id: string;
  label: string;
  contributor: boolean;
}

export interface GitStatus {
  branch: string | null;
  changed: Array<{ path: string; status: string }>;
  worktrees: Array<{ path: string; branch: string | null }>;
}

export type { AppEvent };
