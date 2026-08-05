import { app, safeStorage } from "electron";
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { readdir, stat, open } from "node:fs/promises";
import { homedir } from "node:os";
import type { AppSettings, SessionSummary } from "@muse/protocol";

export interface SettingsStore {
  load(): AppSettings;
  save(s: AppSettings): void;
}

export function makeSettingsStore(dir: string, encrypt?: (s: string) => string, decrypt?: (s: string) => string): SettingsStore {
  const file = join(dir, "settings.json");
  const enc = encrypt ?? ((s: string) => s);
  const dec = decrypt ?? ((s: string) => s);
  return {
    load(): AppSettings {
      try {
        const j = JSON.parse(readFileSync(file, "utf8"));
        return {
          provider: j.provider ?? "echo",
          model: j.model,
          workspace: j.workspace ?? process.cwd(),
          openrouterKey: j.openrouterKeyEnc ? dec(j.openrouterKeyEnc) : undefined,
          effort: j.effort ?? "high",
          approvalMode: j.approvalMode ?? "on-request",
          yolo: j.yolo ?? false,
          projects: Array.isArray(j.projects) ? j.projects : [],
        };
      } catch {
        return { provider: "echo", workspace: process.cwd(), effort: "high", approvalMode: "on-request", yolo: false, projects: [] };
      }
    },
    save(s: AppSettings): void {
      mkdirSync(dir, { recursive: true });
      const tmp = join(dir, ".settings.json.tmp");
      writeFileSync(tmp, JSON.stringify({
        provider: s.provider,
        model: s.model,
        workspace: s.workspace,
        openrouterKeyEnc: s.openrouterKey ? enc(s.openrouterKey) : undefined,
        effort: s.effort ?? "high",
        approvalMode: s.approvalMode ?? "on-request",
        yolo: s.yolo ?? false,
        projects: s.projects ?? [],
      }, null, 2));
      renameSync(tmp, file);
    },
  };
}

export function appSettingsStore(): SettingsStore {
  return makeSettingsStore(
    app.getPath("userData"),
    (s) => safeStorage.encryptString(s).toString("base64"),
    (s) => safeStorage.decryptString(Buffer.from(s, "base64")),
  );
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
    if (!r) continue;
    if (rec.payload_type === "runtime.session.metadata") {
      if (typeof r.workspace_root === "string") summary.workspaceRoot = r.workspace_root;
      if (typeof r.model_id === "string") summary.model = r.model_id;
    } else if (rec.payload_type === "runtime.command_intake.received" && summary.title === sessionId.slice(0, 8)) {
      const prompt = r.command?.prompt;
      if (typeof prompt === "string" && prompt.trim()) {
        summary.title = prompt.replace(/\s+/g, " ").trim().slice(0, 60);
      }
    }
    if (summary.workspaceRoot && summary.title !== sessionId.slice(0, 8)) break;
  }
  return summary;
}

export async function listSessionSummaries(): Promise<SessionSummary[]> {
  const root = join(homedir(), ".local", "share", "muse", "sessions");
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
