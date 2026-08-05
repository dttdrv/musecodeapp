import { execFile } from "node:child_process";
import type { SkillInfo } from "@muse/protocol";
import { locateMuse } from "./cli-locator.js";

const TIMEOUT_MS = 10_000;

// `muse skills list --json` emits { skills: [...], diagnostics: [...] } where each
// skill row has id/scope/activation/description/path (activation "on" = enabled).
export async function listSkills(): Promise<SkillInfo[]> {
  try {
    const bin = await locateMuse();
    const out = await new Promise<string>((resolve, reject) => {
      execFile(bin, ["skills", "list", "--json"], { timeout: TIMEOUT_MS, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => {
        if (err) reject(err);
        else resolve(stdout);
      });
    });
    const j = JSON.parse(out);
    const rows: any[] = Array.isArray(j) ? j : (j.skills ?? j.rows ?? []);
    return rows.map((r) => ({
      id: String(r.id ?? r.name ?? ""),
      scope: String(r.scope ?? ""),
      enabled: r.activation !== "off",
      description: String(r.short_description ?? r.description ?? ""),
      path: String(r.path ?? ""),
    })).filter((s) => s.id);
  } catch {
    return [];
  }
}

export async function setSkillEnabled(id: string, scope: string, enabled: boolean): Promise<{ ok: boolean; error?: string }> {
  try {
    const bin = await locateMuse();
    await new Promise<void>((resolve, reject) => {
      execFile(bin, ["skills", enabled ? "enable" : "disable", id, "--scope", scope, "--json"], { timeout: TIMEOUT_MS }, (err, _stdout, stderr) => {
        if (err) reject(new Error(stderr?.trim() || err.message));
        else resolve();
      });
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
