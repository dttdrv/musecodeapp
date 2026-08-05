import { ipcMain, BrowserWindow, shell } from "electron";
import { readFile } from "node:fs/promises";
import { existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { IPC, type StartTurnRequest, type AppSettings, type McpServer } from "@muse/protocol";
import { SessionRunner } from "./session-runner.js";
import { locateMuse, cliVersion } from "./cli-locator.js";
import { startAdapter, FREE_MODELS } from "./openrouter/server.js";
import { appSettingsStore, listSessionSummaries, openSession, deleteSession } from "./config-store.js";
import { channelStatus, checkCliUpdate, listMetaModels } from "./channel-service.js";
import { readMcpServers, writeMcpServers } from "./mcp-config.js";
import { listSkills, setSkillEnabled } from "./skills-service.js";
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
    await runner.startTurn(req, env, settings.load());
  });

  ipcMain.handle(IPC.cancelTurn, () => runner?.cancel());
  ipcMain.handle(IPC.listSessions, () => listSessionSummaries());
  ipcMain.handle(IPC.sessionsOpen, (_e, sessionId: string) => openSession(sessionId));
  ipcMain.handle(IPC.sessionsDelete, (_e, sessionId: string) => deleteSession(sessionId));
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

  ipcMain.handle(IPC.mcpList, (_e, req: { workspace?: string } = {}) => {
    const workspace = req.workspace ?? settings.load().workspace;
    return readMcpServers(workspace);
  });
  ipcMain.handle(IPC.mcpSave, (_e, req: { workspace?: string; servers?: Array<McpServer & { enabled?: boolean }> } = {}) => {
    const workspace = req.workspace ?? settings.load().workspace;
    writeMcpServers(workspace, req.servers ?? []);
  });

  ipcMain.handle(IPC.skillsList, () => listSkills());
  ipcMain.handle(IPC.skillsSetEnabled, (_e, req: { id: string; scope: string; enabled: boolean }) =>
    setSkillEnabled(req.id, req.scope, req.enabled));

  ipcMain.handle(IPC.projectsList, async () => {
    const s = settings.load();
    const seen = new Set<string>();
    const out: string[] = [];
    const push = (p: string) => {
      if (p && !seen.has(p)) { seen.add(p); out.push(p); }
    };
    for (const p of s.projects ?? []) push(p);
    for (const sum of await listSessionSummaries()) push(sum.workspaceRoot);
    return out.sort((a, b) => Number(existsSync(b)) - Number(existsSync(a))); // existing dirs first
  });
  ipcMain.handle(IPC.projectsAdd, (_e, req: { path: string }) => {
    if (!req.path || !existsSync(req.path) || !statSync(req.path).isDirectory()) {
      throw new Error(`not a directory: ${req.path}`);
    }
    const s = settings.load();
    const projects = s.projects ?? [];
    if (!projects.includes(req.path)) {
      s.projects = [...projects, req.path];
      settings.save(s);
    }
    return s.projects;
  });

  ipcMain.handle(IPC.listModels, async () => {
    const s = settings.load();
    if (s.provider === "openrouter") {
      return FREE_MODELS.map((m) => ({ id: m.id, label: m.name, contributor: false }));
    }
    if (s.provider === "meta") return listMetaModels();
    return [];
  });

  ipcMain.handle(IPC.channelStatus, () => channelStatus());
  ipcMain.handle(IPC.cliVersion, () => cliVersion());
  ipcMain.handle(IPC.checkCliUpdate, async () => { await checkCliUpdate(); return channelStatus(); });
  ipcMain.handle(IPC.appUpdateCheck, () => checkAppUpdate());
  ipcMain.handle(IPC.voiceStart, (e) => voiceStart((t) => e.sender.send(IPC.voiceTranscript, t)));
  ipcMain.handle(IPC.voiceStop, () => voiceStop());
}
