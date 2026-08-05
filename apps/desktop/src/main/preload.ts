import { contextBridge, ipcRenderer } from "electron";
import { IPC, type StartTurnRequest, type AppEvent, type AppSettings } from "@muse/protocol";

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
  exportSession: (sessionId: string) => ipcRenderer.invoke(IPC.exportSession, sessionId),
  getSettings: () => ipcRenderer.invoke(IPC.getSettings),
  setSettings: (s: AppSettings) => ipcRenderer.invoke(IPC.setSettings, s),
  paymentGate: () => ipcRenderer.invoke(IPC.paymentGate),
  openExternal: (url: string) => ipcRenderer.invoke(IPC.openExternal, url),
  mcpList: () => ipcRenderer.invoke(IPC.mcpList),
  mcpSave: (servers: unknown[]) => ipcRenderer.invoke(IPC.mcpSave, servers),
  listModels: () => ipcRenderer.invoke(IPC.listModels),
  channelStatus: () => ipcRenderer.invoke(IPC.channelStatus),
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
