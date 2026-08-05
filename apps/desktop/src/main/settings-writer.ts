import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface McpServer { name: string; command: string; args?: string[] }
export class SettingsLockedError extends Error {
  constructor() { super("Muse settings are locked by a running muse process"); }
}

const FILE = "settings.json";
const LOCK = ".settings.json.lock";
const MCP_KEY = "mcp_servers";

export function readMuseSettings(dir: string): Record<string, any> {
  return JSON.parse(readFileSync(join(dir, FILE), "utf8"));
}

export function writeMcpServers(dir: string, servers: McpServer[], opts: { lockWaitMs?: number } = {}): void {
  for (const s of servers) {
    if (!s.name?.trim()) throw new Error("server name must not be blank");
    if (!s.command?.trim()) throw new Error("server command must not be blank");
  }
  const lockPath = join(dir, LOCK);
  const deadline = Date.now() + (opts.lockWaitMs ?? 5000);
  while (existsSync(lockPath)) {
    if (Date.now() > deadline) throw new SettingsLockedError();
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  }
  const current = existsSync(join(dir, FILE)) ? readMuseSettings(dir) : { schema_version: 1 };
  const next = {
    ...current,
    schema_version: 1,
    [MCP_KEY]: servers.map((s) => ({ name: s.name.trim(), command: s.command.trim(), ...(s.args?.length ? { args: s.args } : {}) })),
  };
  const tmp = join(dir, `.settings.json.${process.pid}.tmp`);
  writeFileSync(tmp, JSON.stringify(next, null, 2));
  renameSync(tmp, join(dir, FILE));
}
