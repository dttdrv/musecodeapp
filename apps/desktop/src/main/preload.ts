import { contextBridge, ipcRenderer } from "electron";
import { IPC, type StartTurnRequest, type AppEvent, type AppSettings, type McpServer, type SkillInfo, type OpenedSession, type GitStatus } from "@muse/protocol";

contextBridge.exposeInMainWorld("muse", {
  startTurn: (req: StartTurnRequest) => ipcRenderer.invoke(IPC.startTurn, req),
  cancelTurn: () => ipcRenderer.invoke(IPC.cancelTurn),
  onEvent: (cb: (e: AppEvent) => void) => {
    const l = (_: unknown, e: AppEvent) => cb(e);
    ipcRenderer.on(IPC.event, l);
    return () => ipcRenderer.off(IPC.event, l);
  },
  onExit: (cb: (x: { code: number | null; stderrTail: string }) => void) => {
    const l = (_: unknown, x: { code: number | null; stderrTail: string }) => cb(x);
    ipcRenderer.on(IPC.exit, l);
    return () => ipcRenderer.off(IPC.exit, l);
  },
  listSessions: () => ipcRenderer.invoke(IPC.listSessions),
  openSession: (sessionId: string): Promise<OpenedSession> => ipcRenderer.invoke(IPC.sessionsOpen, sessionId),
  deleteSession: (sessionId: string): Promise<{ ok: boolean }> => ipcRenderer.invoke(IPC.sessionsDelete, sessionId),
  exportSession: (sessionId: string) => ipcRenderer.invoke(IPC.exportSession, sessionId),
  getSettings: () => ipcRenderer.invoke(IPC.getSettings),
  setSettings: (s: AppSettings) => ipcRenderer.invoke(IPC.setSettings, s),
  paymentGate: () => ipcRenderer.invoke(IPC.paymentGate),
  openExternal: (url: string) => ipcRenderer.invoke(IPC.openExternal, url),
  mcpList: (workspace?: string) => ipcRenderer.invoke(IPC.mcpList, { workspace }),
  mcpSave: (workspace: string, servers: Array<McpServer & { enabled?: boolean }>) =>
    ipcRenderer.invoke(IPC.mcpSave, { workspace, servers }),
  skillsList: (): Promise<SkillInfo[]> => ipcRenderer.invoke(IPC.skillsList),
  setSkillEnabled: (id: string, scope: string, enabled: boolean): Promise<{ ok: boolean; error?: string }> =>
    ipcRenderer.invoke(IPC.skillsSetEnabled, { id, scope, enabled }),
  listProjects: (): Promise<string[]> => ipcRenderer.invoke(IPC.projectsList),
  addProject: (path: string): Promise<string[]> => ipcRenderer.invoke(IPC.projectsAdd, { path }),
  removeProject: (path: string): Promise<string[]> => ipcRenderer.invoke(IPC.projectsRemove, { path }),
  pickFolder: (): Promise<string | null> => ipcRenderer.invoke(IPC.dialogPickFolder),
  pickFiles: (): Promise<string[]> => ipcRenderer.invoke(IPC.dialogPickFiles),
  gitStatus: (workspace: string): Promise<GitStatus> => ipcRenderer.invoke(IPC.gitStatus, { workspace }),
  authStatus: (): Promise<{ loggedIn: boolean; name?: string; email?: string }> => ipcRenderer.invoke(IPC.authStatus),
  authLogin: (): Promise<{ ok: boolean; output: string }> => ipcRenderer.invoke(IPC.authLogin),
  authLoginCancel: (): Promise<void> => ipcRenderer.invoke(IPC.authLoginCancel),
  authSetKey: (key: string): Promise<{ loggedIn: boolean; name?: string; email?: string }> =>
    ipcRenderer.invoke(IPC.authSetKey, { key }),
  authLogout: (): Promise<{ ok: boolean }> => ipcRenderer.invoke(IPC.authLogout),
  listModels: () => ipcRenderer.invoke(IPC.listModels),
  channelStatus: () => ipcRenderer.invoke(IPC.channelStatus),
  cliVersion: (): Promise<string> => ipcRenderer.invoke(IPC.cliVersion),
  checkCliUpdate: () => ipcRenderer.invoke(IPC.checkCliUpdate),
  appUpdateCheck: () => ipcRenderer.invoke(IPC.appUpdateCheck),
  voiceStart: () => ipcRenderer.invoke(IPC.voiceStart),
  voiceStop: () => ipcRenderer.invoke(IPC.voiceStop),
  onVoiceTranscript: (cb: (t: { text: string; final: boolean }) => void) => {
    const l = (_: unknown, t: { text: string; final: boolean }) => cb(t);
    ipcRenderer.on(IPC.voiceTranscript, l);
    return () => ipcRenderer.off(IPC.voiceTranscript, l);
  },
});
