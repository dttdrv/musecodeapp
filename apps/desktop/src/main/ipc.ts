import { ipcMain, BrowserWindow, shell, dialog } from "electron";
import { readFile } from "node:fs/promises";
import { existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { execFile, spawn, type ChildProcess } from "node:child_process";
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
let loginChild: ChildProcess | null = null;

async function readMetaAuth(): Promise<{ loggedIn: boolean; name?: string; email?: string }> {
  try {
    const j = JSON.parse(await readFile(join(homedir(), ".config", "muse", "auth.json"), "utf8"));
    const meta = j?.providers?.meta ?? {};
    const loggedIn = !!(meta.access_token || meta.api_key);
    return { loggedIn, name: meta.user_full_name, email: meta.user_email };
  } catch {
    return { loggedIn: false };
  }
}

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
    // The app owns session ids for new sessions so it can resume them later
    // (and the CLI can resume app sessions with the same id).
    const sessionId = req.sessionId ?? crypto.randomUUID();
    await runner.startTurn({ ...req, sessionId }, env, settings.load());
    return { sessionId };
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
    const hidden = new Set(s.projectsHidden ?? []);
    const seen = new Set<string>();
    const out: string[] = [];
    const push = (p: string) => {
      if (p && !hidden.has(p) && !seen.has(p)) { seen.add(p); out.push(p); }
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
    }
    s.projectsHidden = (s.projectsHidden ?? []).filter((p) => p !== req.path);
    settings.save(s);
    return s.projects;
  });
  ipcMain.handle(IPC.projectsRemove, (_e, req: { path: string }) => {
    const s = settings.load();
    s.projects = (s.projects ?? []).filter((p) => p !== req.path);
    // Hide session-derived projects too, or they reappear on the next list.
    if (!s.projectsHidden?.includes(req.path)) s.projectsHidden = [...(s.projectsHidden ?? []), req.path];
    settings.save(s);
    return s.projects;
  });
  ipcMain.handle(IPC.dialogPickFolder, async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const r = await dialog.showOpenDialog(win!, { properties: ["openDirectory", "createDirectory"] });
    return r.canceled ? null : (r.filePaths[0] ?? null);
  });
  ipcMain.handle(IPC.dialogPickFiles, async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const r = await dialog.showOpenDialog(win!, {
      properties: ["openFile", "multiSelections"],
      filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "gif", "webp", "bmp"] }],
    });
    return r.canceled ? [] : r.filePaths;
  });
  ipcMain.handle(IPC.gitStatus, async (_e, req: { workspace: string }) => {
    const empty = { branch: null, changed: [], worktrees: [] };
    const ws = req.workspace;
    if (!ws || !existsSync(ws)) return empty;
    const run = promisify(execFile);
    try {
      const [{ stdout: branchOut }, { stdout: statusOut }, { stdout: wtOut }] = await Promise.all([
        run("git", ["-C", ws, "rev-parse", "--abbrev-ref", "HEAD"]),
        run("git", ["-C", ws, "status", "--porcelain=v1"]),
        run("git", ["-C", ws, "worktree", "list", "--porcelain"]),
      ]);
      const changed = statusOut.split("\n").filter(Boolean).map((l) => ({
        status: l.slice(0, 2).trim() || "?",
        path: l.slice(3),
      }));
      const worktrees: Array<{ path: string; branch: string | null }> = [];
      let cur: { path?: string; branch?: string | null } = {};
      for (const line of wtOut.split("\n")) {
        if (line.startsWith("worktree ")) cur = { path: line.slice(9), branch: null };
        else if (line.startsWith("branch ")) cur.branch = line.slice(7).replace(/^refs\/heads\//, "");
        else if (line === "" && cur.path) { worktrees.push({ path: cur.path, branch: cur.branch ?? null }); cur = {}; }
      }
      if (cur.path) worktrees.push({ path: cur.path, branch: cur.branch ?? null });
      return { branch: branchOut.trim() || null, changed, worktrees };
    } catch {
      return empty; // not a git repo
    }
  });

  ipcMain.handle(IPC.authStatus, () => readMetaAuth());
  ipcMain.handle(IPC.authLogin, async () => {
    loginChild?.kill();
    const bin = await locateMuse();
    return new Promise<{ ok: boolean; output: string }>((resolve) => {
      let output = "";
      const child = spawn(bin, ["login"], { stdio: ["ignore", "pipe", "pipe"] });
      loginChild = child;
      child.stdout?.on("data", (d) => { output += String(d); });
      child.stderr?.on("data", (d) => { output += String(d); });
      child.on("close", (code) => {
        if (loginChild === child) loginChild = null;
        resolve({ ok: code === 0, output: output.trim() });
      });
    });
  });
  ipcMain.handle(IPC.authLoginCancel, () => { loginChild?.kill(); loginChild = null; });
  ipcMain.handle(IPC.authSetKey, async (_e, req: { key: string }) => {
    if (!req.key?.trim()) throw new Error("empty API key");
    const bin = await locateMuse();
    await new Promise<void>((resolve, reject) => {
      const child = spawn(bin, ["auth", "set", "--provider", "meta", "--api-key-stdin"], { stdio: ["pipe", "ignore", "pipe"] });
      let err = "";
      child.stderr?.on("data", (d) => { err += String(d); });
      child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(err.trim() || `exit ${code}`))));
      child.stdin?.end(req.key.trim() + "\n");
    });
    return readMetaAuth();
  });
  ipcMain.handle(IPC.authLogout, async () => {
    const bin = await locateMuse();
    await promisify(execFile)(bin, ["logout"]).catch(() => {});
    return { ok: true };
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
