import { app, safeStorage } from "electron";
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { readdir, stat } from "node:fs/promises";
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
          provider: j.provider ?? "meta",
          model: j.model,
          workspace: j.workspace ?? process.cwd(),
          openrouterKey: j.openrouterKeyEnc ? dec(j.openrouterKeyEnc) : undefined,
        };
      } catch {
        return { provider: "meta", workspace: process.cwd() };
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
// Titles resolve when a session is opened via `muse export`.
export async function listSessionSummaries(): Promise<SessionSummary[]> {
  const root = join(homedir(), ".local", "share", "muse", "sessions");
  const out: SessionSummary[] = [];
  async function walk(dir: string, depth: number): Promise<void> {
    if (depth > 4) return;
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      const p = join(dir, e.name);
      if (depth === 4) {
        let updatedAt = 0;
        try { updatedAt = (await stat(p)).mtimeMs; } catch { /* ignore */ }
        out.push({ sessionId: e.name, title: e.name.slice(0, 8), workspaceRoot: "", updatedAt });
      } else await walk(p, depth + 1);
    }
  }
  await walk(root, 1);
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}
