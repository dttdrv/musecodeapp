import { app } from "electron";
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { readdir, stat, open, readFile, rm } from "node:fs/promises";
import { homedir } from "node:os";
import type { AppSettings, SessionSummary, OpenedSession } from "@muse/protocol";

export interface SettingsStore {
  load(): AppSettings;
  save(s: AppSettings): void;
}

export function makeSettingsStore(dir: string): SettingsStore {
  const file = join(dir, "settings.json");
  return {
    load(): AppSettings {
      try {
        const j = JSON.parse(readFileSync(file, "utf8"));
        return {
          model: j.model,
          workspace: j.workspace ?? process.cwd(),
          theme: j.theme,
          sidebarWidth: j.sidebarWidth,
          onboarded: j.onboarded,
          accountLabel: j.accountLabel,
          effort: j.effort ?? "high",
          approvalMode: j.approvalMode ?? "on-request",
          yolo: j.yolo ?? false,
          projects: Array.isArray(j.projects) ? j.projects : [],
          projectsHidden: Array.isArray(j.projectsHidden) ? j.projectsHidden : undefined,
          parallelToolCalls: j.parallelToolCalls,
          maxModelSteps: j.maxModelSteps,
          maxToolOutputKb: j.maxToolOutputKb,
          disableSandbox: j.disableSandbox,
          sandboxNetwork: j.sandboxNetwork,
          disableWrite: j.disableWrite,
          disableShell: j.disableShell,
          disableWebTools: j.disableWebTools,
          worktreeMode: j.worktreeMode,
          worktreeBase: j.worktreeBase,
          worktreeExisting: j.worktreeExisting,
          legacyShellTool: j.legacyShellTool,
        };
      } catch {
        return { workspace: process.cwd(), effort: "high", approvalMode: "on-request", yolo: false, projects: [] };
      }
    },
    save(s: AppSettings): void {
      mkdirSync(dir, { recursive: true });
      const tmp = join(dir, ".settings.json.tmp");
      writeFileSync(tmp, JSON.stringify({
        model: s.model,
        workspace: s.workspace,
        theme: s.theme,
        sidebarWidth: s.sidebarWidth,
        onboarded: s.onboarded,
        accountLabel: s.accountLabel,
        effort: s.effort ?? "high",
        approvalMode: s.approvalMode ?? "on-request",
        yolo: s.yolo ?? false,
        projects: s.projects ?? [],
        projectsHidden: s.projectsHidden,
        parallelToolCalls: s.parallelToolCalls,
        maxModelSteps: s.maxModelSteps,
        maxToolOutputKb: s.maxToolOutputKb,
        disableSandbox: s.disableSandbox,
        sandboxNetwork: s.sandboxNetwork,
        disableWrite: s.disableWrite,
        disableShell: s.disableShell,
        disableWebTools: s.disableWebTools,
        worktreeMode: s.worktreeMode,
        worktreeBase: s.worktreeBase,
        worktreeExisting: s.worktreeExisting,
        legacyShellTool: s.legacyShellTool,
      }, null, 2));
      renameSync(tmp, file);
    },
  };
}

export function appSettingsStore(): SettingsStore {
  return makeSettingsStore(app.getPath("userData"));
}

// Sidebar list: scan the CLI's session store (sessions/YYYY/MM/DD/<uuid>/).
// Title/workspace/model are read from the head of each session.jsonl.
const HEAD_BYTES = 64 * 1024;

async function readSummary(dir: string, sessionId: string): Promise<SessionSummary> {
  const summary: SessionSummary = { sessionId, title: sessionId.slice(0, 8), workspaceRoot: "", updatedAt: 0 };
  try { summary.updatedAt = (await stat(dir)).mtimeMs; } catch { /* ignore */ }
  let head = "";
  try {
    const fh = await open(join(dir, "session.jsonl"), "r");
    try {
      const buf = Buffer.alloc(HEAD_BYTES);
      const { bytesRead } = await fh.read(buf, 0, HEAD_BYTES, 0);
      head = buf.toString("utf8", 0, bytesRead);
    } finally { await fh.close(); }
  } catch { return summary; }
  for (const line of head.split("\n")) {
    if (!line) continue;
    let rec: any;
    try { rec = JSON.parse(line); } catch { continue; } // tolerate corrupt/truncated lines
    const r = rec?.payload?.record;
    if (rec.payload_type === "runtime.session.metadata" && r) {
      if (typeof r.workspace_root === "string") summary.workspaceRoot = r.workspace_root;
      if (typeof r.model_id === "string") summary.model = r.model_id;
    } else if (rec.payload_type === "runtime.command_intake.received" && r && summary.title === sessionId.slice(0, 8)) {
      const prompt = r.command?.prompt;
      if (typeof prompt === "string" && prompt.trim()) {
        summary.title = prompt.replace(/\s+/g, " ").trim().slice(0, 60);
      }
    }
    // Current CLI builds record the prompt on the run's started event instead.
    const ev = rec?.payload?.event;
    if (rec.payload_type === "runtime.session" && rec.payload?.kind === "run" &&
        ev?.kind === "started" && summary.title === sessionId.slice(0, 8) &&
        typeof ev.prompt === "string" && ev.prompt.trim()) {
      summary.title = ev.prompt.replace(/\s+/g, " ").trim().slice(0, 60);
    }
    if (summary.workspaceRoot && summary.title !== sessionId.slice(0, 8)) break;
  }
  return summary;
}

const SESSIONS_ROOT = join(homedir(), ".local", "share", "muse", "sessions");

export async function listSessionSummaries(): Promise<SessionSummary[]> {
  const root = SESSIONS_ROOT;
  const dirs: { dir: string; sessionId: string }[] = [];
  async function walk(dir: string, depth: number): Promise<void> {
    if (depth > 4) return;
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      const p = join(dir, e.name);
      if (depth === 4) dirs.push({ dir: p, sessionId: e.name });
      else await walk(p, depth + 1);
    }
  }
  await walk(root, 1);
  const out = await Promise.all(dirs.map((d) => readSummary(d.dir, d.sessionId)));
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}

// Locate sessions/YYYY/MM/DD/<sessionId>/ (same depth layout as the summary walk).
async function findSessionDir(sessionId: string): Promise<string | null> {
  async function walk(dir: string, depth: number): Promise<string | null> {
    if (depth > 4) return null;
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); } catch { return null; }
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      const p = join(dir, e.name);
      if (depth === 4) { if (e.name === sessionId) return p; }
      else {
        const hit = await walk(p, depth + 1);
        if (hit) return hit;
      }
    }
    return null;
  }
  return walk(SESSIONS_ROOT, 1);
}

// Reconstruct turns from the full session.jsonl: a turn starts at each run's
// started event (older builds used runtime.command_intake.received); assistant
// text comes from run events with event.kind "assistant_message_committed"
// (joined with \n\n).
export async function openSession(sessionId: string): Promise<OpenedSession> {
  const dir = await findSessionDir(sessionId);
  if (!dir) throw new Error(`session not found: ${sessionId}`);
  const turns: OpenedSession["turns"] = [];
  let raw = "";
  try { raw = await readFile(join(dir, "session.jsonl"), "utf8"); } catch { /* missing log → empty turns */ }
  for (const line of raw.split("\n")) {
    if (!line) continue;
    let rec: any;
    try { rec = JSON.parse(line); } catch { continue; } // tolerate corrupt lines
    const p = rec?.payload;
    if (rec?.payload_type === "runtime.command_intake.received") {
      const prompt = p?.record?.command?.prompt;
      if (typeof prompt === "string") turns.push({ prompt, text: "" });
    } else if (rec?.payload_type === "runtime.session" && p?.kind === "run" && p?.event?.kind === "started") {
      const prompt = p.event.prompt;
      if (typeof prompt === "string" && prompt.trim()) turns.push({ prompt, text: "" });
    } else if (rec?.payload_type === "runtime.session" && p?.kind === "run" && p?.event?.kind === "assistant_message_committed") {
      const text = p.event.text;
      if (typeof text === "string" && turns.length > 0) {
        const t = turns[turns.length - 1];
        t.text = t.text ? `${t.text}\n\n${text}` : text;
      }
    }
  }
  return { sessionId, turns };
}

export async function deleteSession(sessionId: string): Promise<{ ok: boolean }> {
  const dir = await findSessionDir(sessionId);
  if (!dir) throw new Error(`session not found: ${sessionId}`);
  const resolved = resolve(dir);
  const root = resolve(SESSIONS_ROOT);
  if (resolved !== root && !resolved.startsWith(root + sep)) {
    throw new Error(`refusing to delete path outside sessions root: ${resolved}`);
  }
  await rm(resolved, { recursive: true, force: true });
  return { ok: true };
}
