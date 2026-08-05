import { useEffect, useState } from "react";
import { Button } from "./ui/Button";
import { useApp } from "../store";
import { api } from "../api";
import type { McpServer } from "@muse/protocol";

type EditableServer = McpServer & { enabled: boolean };
const rowInputCls = "rounded-[12px] bg-fill px-3 h-9 text-[13px] outline-none mono";

export function McpView() {
  const settings = useApp((s) => s.settings);
  const [servers, setServers] = useState<EditableServer[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    api.mcpList().then((s) => setServers((s ?? []).map((x) => ({ ...x, enabled: true })))).catch(() => {});
  }, []);

  async function save(): Promise<void> {
    if (!settings) return;
    try {
      await api.mcpSave(settings.workspace, servers.filter((s) => s.id.trim()));
      setStatus("Saved.");
    } catch (e: any) {
      setStatus(e?.message ?? String(e));
    }
  }

  return (
    <div className="flex-1 flex flex-col h-full min-w-0">
      <div className="h-[52px] shrink-0" style={{ WebkitAppRegion: "drag" } as any} />
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[768px] mx-auto px-6 pb-16">
          <h1 className="text-[24px] font-medium mb-1">MCP servers</h1>
          <p className="text-[13px] text-secondary mb-6">
            Written to .mcp.json in the current workspace (key: mcpServers). Disabled servers are omitted. Applies to new turns.
          </p>
          <div className="space-y-3">
            {servers.map((s, i) => (
              <div key={i} className="space-y-1.5 rounded-card bg-fill/50 p-3">
                <div className="flex gap-2 items-center">
                  <input value={s.id} placeholder="name"
                    onChange={(e) => setServers(servers.map((x, j) => j === i ? { ...x, id: e.target.value } : x))}
                    className={`w-44 ${rowInputCls}`} />
                  <select value={s.transport ?? "stdio"}
                    onChange={(e) => setServers(servers.map((x, j) => j === i ? { ...x, transport: e.target.value as "stdio" | "http" } : x))}
                    className={`${rowInputCls} w-24`}>
                    <option value="stdio">stdio</option>
                    <option value="http">http</option>
                  </select>
                  <label className="flex items-center gap-1.5 text-[12px] text-secondary ml-auto cursor-pointer">
                    <input type="checkbox" checked={s.enabled}
                      onChange={(e) => setServers(servers.map((x, j) => j === i ? { ...x, enabled: e.target.checked } : x))}
                      className="accent-[#1793FF]" />
                    on
                  </label>
                  <Button size="sm" variant="ghost" onClick={() => setServers(servers.filter((_, j) => j !== i))}>Remove</Button>
                </div>
                {(s.transport ?? "stdio") === "stdio" ? (
                  <input value={s.command ?? ""} placeholder="command (e.g. npx -y @modelcontextprotocol/server-filesystem)"
                    onChange={(e) => setServers(servers.map((x, j) => j === i ? { ...x, command: e.target.value } : x))}
                    className={`w-full ${rowInputCls}`} />
                ) : (
                  <input value={s.url ?? ""} placeholder="https://…"
                    onChange={(e) => setServers(servers.map((x, j) => j === i ? { ...x, url: e.target.value } : x))}
                    className={`w-full ${rowInputCls}`} />
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-3 mt-4">
            <Button size="sm" variant="secondary"
              onClick={() => setServers([...servers, { id: "", transport: "stdio", command: "", enabled: true }])}>
              Add server
            </Button>
            <Button size="sm" onClick={() => void save()}>Save</Button>
            {status && <span className="text-[13px] text-secondary">{status}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
