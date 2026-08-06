import type { AppEvent } from "./normalize.js";

export const IPC = {
  startTurn: "session:start-turn",
  cancelTurn: "session:cancel-turn",
  event: "session:event",
  exit: "session:exit",
  listSessions: "history:list",
  exportSession: "history:export",
  sessionsOpen: "sessions:open",
  sessionsDelete: "sessions:delete",
  getSettings: "settings:get",
  setSettings: "settings:set",
  paymentGate: "settings:payment-gate",
  openExternal: "shell:open-external",
  mcpList: "mcp:list",
  mcpSave: "mcp:save",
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
  voiceStart: "voice:start",
  voiceStop: "voice:stop",
  voiceTranscript: "voice:transcript",
} as const;

export type ProviderMode = "meta" | "openrouter" | "echo";

export interface StartTurnRequest {
  prompt: string;
  workspace: string;
  provider: ProviderMode;
  model?: string;
  sessionId?: string;
  images?: string[];
  trusted: boolean;
}

export type ReasoningEffort = "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "ultra";
export type ApprovalMode = "untrusted" | "on-request" | "never";

export interface SessionSummary {
  sessionId: string;
  title: string;
  workspaceRoot: string;
  updatedAt: number;
  model?: string;
}

export interface AppSettings {
  provider: ProviderMode;
  model?: string;
  openrouterKey?: string;
  workspace: string;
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

export interface McpServer {
  id: string;
  transport?: "stdio" | "http";
  command?: string;
  args?: string[];
  url?: string;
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
