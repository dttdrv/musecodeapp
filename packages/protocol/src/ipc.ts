import type { AppEvent } from "./normalize.js";

export const IPC = {
  startTurn: "session:start-turn",
  cancelTurn: "session:cancel-turn",
  event: "session:event",
  exit: "session:exit",
  listSessions: "history:list",
  exportSession: "history:export",
  getSettings: "settings:get",
  setSettings: "settings:set",
  paymentGate: "settings:payment-gate",
  openExternal: "shell:open-external",
  mcpList: "mcp:list",
  mcpSave: "mcp:save",
  listModels: "models:list",
  channelStatus: "updates:channel-status",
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
  trusted: boolean;
}

export interface SessionSummary {
  sessionId: string;
  title: string;
  workspaceRoot: string;
  updatedAt: number;
}

export interface AppSettings {
  provider: ProviderMode;
  model?: string;
  openrouterKey?: string;
  workspace: string;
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

export type { AppEvent };
