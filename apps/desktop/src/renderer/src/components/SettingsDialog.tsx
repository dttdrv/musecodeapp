import { useEffect, useState } from "react";
import { Dialog } from "./ui/Dialog";
import { Button } from "./ui/Button";
import { useApp } from "../store";
import { api } from "../api";
import type { AppSettings, ProviderMode } from "@muse/protocol";

interface McpServer { name: string; command: string; args?: string[] }

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  const [draft, setDraft] = useState<AppSettings | null>(null);
  const [servers, setServers] = useState<McpServer[]>([]);
  const [mcpError, setMcpError] = useState<string | null>(null);
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);

  useEffect(() => { if (open && settings) setDraft({ ...settings }); }, [open, settings]);
  useEffect(() => {
    if (open) api.mcpList().then((s) => setServers(s ?? [])).catch(() => {});
  }, [open]);

  if (!draft) return null;

  function setProvider(provider: ProviderMode): void {
    setDraft((d) => d && { ...d, provider });
  }
  async function save(): Promise<void> {
    await saveSettings(draft!);
    try {
      await api.mcpSave(servers);
      setMcpError(null);
      onClose();
    } catch (e: any) {
      setMcpError(e?.message ?? String(e));
    }
  }

  return (
    <Dialog open={open} onClose={onClose}>
      <h2 className="text-[17px] font-semibold mb-4">Settings</h2>

      <section className="space-y-2 mb-6">
        <h3 className="text-[13px] font-semibold text-secondary">Provider</h3>
        <div className="flex gap-2 flex-wrap">
          {(["meta", "openrouter", "echo"] as const).map((p) => (
            <button key={p} onClick={() => setProvider(p)}
              className={`rounded-full px-4 h-9 text-[13px] font-medium press transition-colors duration-100 cursor-pointer
                ${draft!.provider === p ? "bg-[#111112] text-[#F2F4F6] dark:bg-[#F2F4F6] dark:text-[#111112]" : "bg-fill text-secondary"}`}>
              {p === "meta" ? "Meta (pay-as-you-go)" : p === "openrouter" ? "OpenRouter (free test)" : "Echo (offline)"}
            </button>
          ))}
        </div>
        {draft!.provider === "openrouter" && (
          <input
            type="password"
            placeholder="OpenRouter API key (sk-or-…)"
            defaultValue={draft!.openrouterKey ?? ""}
            onChange={(e) => setDraft((d) => d && { ...d, openrouterKey: e.target.value })}
            className="w-full rounded-card bg-fill px-3 h-10 text-[13px] outline-none mono"
          />
        )}
        {draft!.provider === "meta" && (
          <p className="text-[13px] text-secondary">
            Uses your Meta login from the Muse CLI. Pay-as-you-go is managed at dev.meta.ai.
          </p>
        )}
      </section>

      <section className="space-y-2 mb-6">
        <h3 className="text-[13px] font-semibold text-secondary">Workspace</h3>
        <input
          value={draft!.workspace}
          onChange={(e) => setDraft((d) => d && { ...d, workspace: e.target.value })}
          className="w-full rounded-card bg-fill px-3 h-10 text-[13px] outline-none mono"
        />
      </section>

      <section className="space-y-2 mb-6">
        <h3 className="text-[13px] font-semibold text-secondary">MCP servers</h3>
        {servers.map((s, i) => (
          <div key={i} className="flex gap-2">
            <input value={s.name} placeholder="name"
              onChange={(e) => setServers(servers.map((x, j) => j === i ? { ...x, name: e.target.value } : x))}
              className="w-32 rounded-[12px] bg-fill px-3 h-9 text-[13px] outline-none" />
            <input value={s.command} placeholder="command (e.g. npx -y server-pkg)"
              onChange={(e) => setServers(servers.map((x, j) => j === i ? { ...x, command: e.target.value } : x))}
              className="flex-1 rounded-[12px] bg-fill px-3 h-9 text-[13px] outline-none mono" />
            <Button size="sm" variant="ghost" onClick={() => setServers(servers.filter((_, j) => j !== i))}>Remove</Button>
          </div>
        ))}
        <Button size="sm" variant="secondary" onClick={() => setServers([...servers, { name: "", command: "" }])}>
          Add server
        </Button>
        {mcpError && <p className="text-[13px] text-destructive">{mcpError}</p>}
        <p className="text-[11px] text-secondary">Written to ~/.config/muse/settings.json. Applies to new turns.</p>
      </section>

      <section className="space-y-2 mb-6">
        <h3 className="text-[13px] font-semibold text-secondary">About</h3>
        <p className="text-[13px] text-secondary">Muse Code App 0.1.0 · updates via GitHub Releases</p>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => void api.appUpdateCheck().then((r) => setUpdateStatus(r.status))}>
            Check for app updates
          </Button>
          {updateStatus && <span className="text-[13px] text-secondary">{updateStatus}</span>}
        </div>
      </section>

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={() => void save()}>Save</Button>
      </div>
    </Dialog>
  );
}
