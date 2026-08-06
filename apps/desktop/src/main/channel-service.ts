import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { ChannelInfo, ModelRow } from "@muse/protocol";
import { locateMuse } from "./cli-locator.js";

const CHANNEL_URL = "https://api.meta.ai/muse-code/channels/muse-stable";
const MODELS_URL = "https://api.meta.ai/muse-code/models";

export function parseChannel(json: any, installedVersion: string): ChannelInfo {
  const urgency = ["none", "encouraged", "must_download"].includes(json?.urgency) ? json.urgency : "none";
  return {
    channel: String(json?.channel ?? "muse-stable"),
    version: String(json?.version ?? ""),
    urgency,
    notificationText: String(json?.notification_text ?? ""),
    installedVersion,
    updateAvailable: !!json?.version && json.version !== installedVersion,
  };
}

export async function channelStatus(): Promise<ChannelInfo> {
  let installed = "unknown";
  try {
    installed = (await readFile(join(homedir(), ".local", "bin", ".muse-version"), "utf8")).trim();
  } catch { /* not installed via launcher */ }
  const res = await fetch(CHANNEL_URL, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`channel fetch failed: ${res.status}`);
  return parseChannel(await res.json(), installed);
}

export async function checkCliUpdate(): Promise<void> {
  const bin = await locateMuse();
  await promisify(execFile)(bin, ["--version"], {
    env: { ...process.env, MUSE_SYNC_UPDATE: "1" },
    timeout: 120_000,
  });
}

// Live model catalog from Meta, using the local CLI credential. The token is
// read and used in this process only — it never reaches the renderer.
export async function listMetaModels(): Promise<ModelRow[]> {
  let token: string | undefined;
  try {
    const j = JSON.parse(await readFile(join(homedir(), ".config", "muse", "auth.json"), "utf8"));
    token = j?.providers?.meta?.api_key ?? j?.providers?.meta?.access_token;
  } catch { /* not logged in */ }
  if (!token) return [];
  const res = await fetch(MODELS_URL, {
    headers: { authorization: `Bearer ${token}`, "x-api-version": "1.0.0" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];
  const j: any = await res.json();
  const rows: any[] = j?.rows ?? j?.models ?? j?.data ?? (Array.isArray(j) ? j : []);
  return rows.map((r) => ({
    id: String(r.id ?? r.model ?? ""),
    label: String(r.display_name ?? r.name ?? r.id ?? ""),
    contributor: String(r.id ?? "").includes("-contributor"),
  })).filter((r) => r.id);
}
