import type { AppEvent, AppSettings, SessionSummary, ChannelInfo, StartTurnRequest, ModelRow, McpServer, SkillInfo, OpenedSession } from "@muse/protocol";

export interface MuseBridge {
  startTurn(req: StartTurnRequest): Promise<void>;
  cancelTurn(): Promise<void>;
  onEvent(cb: (e: AppEvent) => void): () => void;
  onExit(cb: (x: { code: number | null; stderrTail: string }) => void): () => void;
  listSessions(): Promise<SessionSummary[]>;
  exportSession(sessionId: string): Promise<unknown>;
  getSettings(): Promise<AppSettings>;
  setSettings(s: AppSettings): Promise<void>;
  paymentGate(): Promise<{ require_payment: boolean; action_url?: string }>;
  openExternal(url: string): Promise<void>;
  mcpList(workspace?: string): Promise<McpServer[]>;
  mcpSave(workspace: string, servers: Array<McpServer & { enabled?: boolean }>): Promise<void>;
  skillsList(): Promise<SkillInfo[]>;
  setSkillEnabled(id: string, scope: string, enabled: boolean): Promise<{ ok: boolean; error?: string }>;
  listProjects(): Promise<string[]>;
  addProject(path: string): Promise<string[]>;
  openSession(sessionId: string): Promise<OpenedSession>;
  deleteSession(sessionId: string): Promise<{ ok: boolean }>;
  listModels(): Promise<ModelRow[]>;
  channelStatus(): Promise<ChannelInfo>;
  cliVersion(): Promise<string>;
  checkCliUpdate(): Promise<ChannelInfo>;
  appUpdateCheck(): Promise<{ status: string }>;
  voiceStart(): Promise<void>;
  voiceStop(): Promise<void>;
  onVoiceTranscript(cb: (t: { text: string; final: boolean }) => void): () => void;
}

// Lazy: accessing `window` at module scope breaks node-side tests.
let _api: MuseBridge | null = null;
export function getApi(): MuseBridge {
  if (!_api) _api = (window as any).muse as MuseBridge;
  return _api!;
}

// Drop-in proxy so `api.startTurn(...)` keeps working in the renderer.
export const api: MuseBridge = new Proxy({} as MuseBridge, {
  get: (_t, prop: keyof MuseBridge) => getApi()[prop] as never,
});
