import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import type { McpServer } from "@muse/protocol";

// Workspace-level MCP config: <workspace>/.mcp.json with key "mcpServers".
const FILE = ".mcp.json";

export function readMcpServers(workspace: string): McpServer[] {
  try {
    const j = JSON.parse(readFileSync(join(workspace, FILE), "utf8"));
    const rows: any[] = Array.isArray(j?.mcpServers) ? j.mcpServers : [];
    return rows
      .filter((r) => r && typeof r.id === "string" && r.id)
      .map((r) => ({
        id: r.id,
        transport: r.transport === "http" ? "http" as const : r.transport === "stdio" ? "stdio" as const : undefined,
        command: typeof r.command === "string" ? r.command : undefined,
        args: Array.isArray(r.args) ? r.args.map(String) : undefined,
        url: typeof r.url === "string" ? r.url : undefined,
      }));
  } catch {
    return []; // missing or corrupt file
  }
}

// Incoming servers may carry a UI-only `enabled` flag; disabled ones are omitted.
export function writeMcpServers(workspace: string, servers: Array<McpServer & { enabled?: boolean }>): void {
  const rows = servers
    .filter((s) => s.enabled !== false && s.id?.trim())
    .map((s) => {
      const out: Record<string, unknown> = { id: s.id.trim() };
      if (s.transport) out.transport = s.transport;
      if (s.transport === "http" || s.url) {
        if (s.url) out.url = s.url;
      } else {
        if (s.command) out.command = s.command;
        if (s.args?.length) out.args = s.args;
      }
      return out;
    });
  const file = join(workspace, FILE);
  const tmp = join(workspace, `.mcp.json.${process.pid}.tmp`);
  writeFileSync(tmp, JSON.stringify({ mcpServers: rows }, null, 2));
  renameSync(tmp, file);
}
