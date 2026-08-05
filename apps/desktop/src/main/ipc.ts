import { ipcMain, BrowserWindow, shell } from "electron";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { IPC, type StartTurnRequest, type AppSettings } from "@muse/protocol";
import { SessionRunner } from "./session-runner.js";
import { locateMuse } from "./cli-locator.js";
import { startAdapter, FREE_MODELS } from "./openrouter/server.js";
import { appSettingsStore, listSessionSummaries } from "./config-store.js";
import { channelStatus, checkCliUpdate, listMetaModels } from "./channel-service.js";
import { readMuseSettings, writeMcpServers, type McpServer } from "./settings-writer.js";
import { checkAppUpdate } from "./updater.js";
import { voiceStart, voiceStop } from "./voice/asr-client.js";

let runner: SessionRunner | null = null;
let adapter: { port: number; close(): Promise<void> } | null = null;

function send(channel: string, payload: unknown): void {
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send(channel, payload);
}

export function registerIpc(): void {
  const settings = appSettingsStore();
  const museConfigDir = join(homedir(), ".config", "muse");

  ipcMain.handle(IPC.startTurn, async (_e, req: StartTurnRequest) => {
    const env: NodeJS.ProcessEnv = { ...process.env };
    if (req.provider === "openrouter") {
      const s = settings.load();
      if (!s.openrouterKey) throw new Error("OpenRouter API key not set (Settings → Provider)");
      if (!adapter) adapter = await startAdapter({ apiKey: s.openrouterKey, model: req.model ?? FREE_MODELS[0].id });
      env.MUSE_ADAPTER_URL = `http://127.0.0.1:${adapter.port}`;
      env.META_API_KEY = s.openrouterKey;
    }
    runner = new SessionRunner({
      onEvent: (ev) => send(IPC.event, ev),
      onExit: (code, stderrTail) => send(IPC.exit, { code, stderrTail }),
    });
    await runner.startTurn(req, env);
  });

  ipcMain.handle(IPC.cancelTurn, () => runner?.cancel());
  ipcMain.handle(IPC.listSessions, () => listSessionSummaries());
  ipcMain.handle(IPC.exportSession, async (_e, sessionId: string) => {
    const bin = await locateMuse();
    const out = `/tmp/muse-export-${sessionId}.json`;
    await promisify(execFile)(bin, ["export", "--session", sessionId, "--out", out]);
    return JSON.parse(await readFile(out, "utf8"));
  });
  ipcMain.handle(IPC.getSettings, () => settings.load());
  ipcMain.handle(IPC.setSettings, (_e, s: AppSettings) => settings.save(s));

  ipcMain.handle(IPC.paymentGate, async () => {
    try {
      const j = JSON.parse(await readFile(join(museConfigDir, "auth.json"), "utf8"));
      const meta = j?.providers?.meta ?? {};
      return { require_payment: !!meta.require_payment, action_url: meta.action_url ?? "https://dev.meta.ai" };
    } catch {
      return { require_payment: false };
    }
  });
  ipcMain.handle(IPC.openExternal, (_e, url: string) => shell.openExternal(url));

  ipcMain.handle(IPC.mcpList, () => {
    try { return readMuseSettings(museConfigDir).mcp_servers ?? []; } catch { return []; }
  });
  ipcMain.handle(IPC.mcpSave, (_e, servers: McpServer[]) => writeMcpServers(museConfigDir, servers));

  ipcMain.handle(IPC.listModels, async () => {
    const s = settings.load();
    if (s.provider === "openrouter") {
      return FREE_MODELS.map((m) => ({ id: m.id, label: m.name, contributor: false }));
    }
    if (s.provider === "meta") return listMetaModels();
    return [];
  });

  ipcMain.handle(IPC.channelStatus, () => channelStatus());
  ipcMain.handle(IPC.checkCliUpdate, async () => { await checkCliUpdate(); return channelStatus(); });
  ipcMain.handle(IPC.appUpdateCheck, () => checkAppUpdate());
  ipcMain.handle(IPC.voiceStart, (e) => voiceStart((t) => e.sender.send(IPC.voiceTranscript, t)));
  ipcMain.handle(IPC.voiceStop, () => voiceStop());
}
