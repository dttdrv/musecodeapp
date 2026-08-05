import { useEffect, useState } from "react";
import { Dialog } from "./ui/Dialog";
import { Button } from "./ui/Button";
import { useApp } from "../store";
import { api } from "../api";
import type { AppSettings, ApprovalMode, McpServer, ProviderMode, ReasoningEffort, SkillInfo } from "@muse/protocol";

type Tab = "general" | "mcp" | "skills" | "about";
type EditableServer = McpServer & { enabled: boolean; argsText?: string };

const EFFORTS: ReasoningEffort[] = ["none", "minimal", "low", "medium", "high", "xhigh", "ultra"];
const APPROVAL_MODES: { id: ApprovalMode; label: string }[] = [
  { id: "on-request", label: "Supervised (default)" },
  { id: "untrusted", label: "Untrusted — ask for everything" },
  { id: "never", label: "Bypass permissions" },
];

const inputCls = "w-full rounded-card bg-fill px-3 h-10 text-[13px] outline-none mono";
const rowInputCls = "rounded-[12px] bg-fill px-3 h-9 text-[13px] outline-none mono";

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  const [tab, setTab] = useState<Tab>("general");
  const [draft, setDraft] = useState<AppSettings | null>(null);
  const [servers, setServers] = useState<EditableServer[]>([]);
  const [skills, setSkills] = useState<SkillInfo[]>([]);
  const [skillsError, setSkillsError] = useState<string | null>(null);
  const [mcpError, setMcpError] = useState<string | null>(null);
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);

  useEffect(() => { if (open && settings) setDraft({ ...settings }); }, [open, settings]);
  useEffect(() => {
    if (!open) return;
    api.mcpList().then((s) => setServers((s ?? []).map((x) => ({ ...x, enabled: true })))).catch(() => {});
    api.skillsList().then(setSkills).catch(() => setSkills([]));
  }, [open]);

  if (!draft) return null;

  function setProvider(provider: ProviderMode): void {
    setDraft((d) => d && { ...d, provider });
  }

  async function toggleSkill(sk: SkillInfo): Promise<void> {
    const next = !sk.enabled;
    const r = await api.setSkillEnabled(sk.id, sk.scope, next);
    if (r.ok) {
      setSkills((xs) => xs.map((x) => x.id === sk.id ? { ...x, enabled: next } : x));
      setSkillsError(null);
    } else {
      setSkillsError(r.error ?? "failed");
    }
  }

  async function save(): Promise<void> {
    await saveSettings(draft!);
    try {
      await api.mcpSave(draft!.workspace, servers.filter((s) => s.id.trim()));
      setMcpError(null);
      onClose();
    } catch (e: any) {
      setMcpError(e?.message ?? String(e));
    }
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "general", label: "General" },
    { id: "mcp", label: "MCP servers" },
    { id: "skills", label: "Skills" },
    { id: "about", label: "About" },
  ];

  return (
    <Dialog open={open} onClose={onClose}>
      <h2 className="text-[17px] font-semibold mb-3">Settings</h2>
      <div className="flex gap-1 mb-5 border-b border-divider -mx-1 px-1">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-3 h-9 text-[13px] font-medium rounded-t-[10px] cursor-pointer hover-fade
              ${tab === t.id ? "text-primary-text border-b-2 border-accent" : "text-secondary"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "general" && (
        <>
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
                className={inputCls}
              />
            )}
            {draft!.provider === "meta" && (
              <p className="text-[13px] text-secondary">
                Uses your Meta login from the Muse CLI. Pay-as-you-go is managed at dev.meta.ai.
                Contributor models (…-contributor) share data to improve Meta products at lower pricing.
              </p>
            )}
          </section>

          <section className="space-y-2 mb-6">
            <h3 className="text-[13px] font-semibold text-secondary">Workspace</h3>
            <input
              value={draft!.workspace}
              onChange={(e) => setDraft((d) => d && { ...d, workspace: e.target.value })}
              className={inputCls}
            />
          </section>

          <section className="space-y-2 mb-6">
            <h3 className="text-[13px] font-semibold text-secondary">Reasoning effort</h3>
            <div className="flex gap-1.5 flex-wrap">
              {EFFORTS.map((e) => (
                <button key={e}
                  onClick={() => setDraft((d) => d && { ...d, effort: e })}
                  className={`rounded-full px-3 h-8 text-[12px] font-medium press cursor-pointer
                    ${(draft!.effort ?? "high") === e ? "bg-[#111112] text-[#F2F4F6] dark:bg-[#F2F4F6] dark:text-[#111112]" : "bg-fill text-secondary"}`}>
                  {e}
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-2 mb-6">
            <h3 className="text-[13px] font-semibold text-secondary">Tool approvals</h3>
            <div className="flex gap-1.5 flex-wrap">
              {APPROVAL_MODES.map((m) => (
                <button key={m.id}
                  onClick={() => setDraft((d) => d && { ...d, approvalMode: m.id })}
                  className={`rounded-full px-3 h-8 text-[12px] font-medium press cursor-pointer
                    ${(draft!.approvalMode ?? "on-request") === m.id ? "bg-[#111112] text-[#F2F4F6] dark:bg-[#F2F4F6] dark:text-[#111112]" : "bg-fill text-secondary"}`}>
                  {m.label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-[13px] pt-1 cursor-pointer">
              <input type="checkbox"
                checked={draft!.yolo ?? false}
                onChange={(e) => setDraft((d) => d && { ...d, yolo: e.target.checked })}
                className="accent-[#1793FF]" />
              YOLO — disable approvals <em>and</em> sandboxing for this workspace
            </label>
          </section>
        </>
      )}

      {tab === "mcp" && (
        <section className="space-y-2 mb-6">
          {servers.map((s, i) => (
            <div key={i} className="space-y-1.5 rounded-card bg-fill/50 p-2">
              <div className="flex gap-2 items-center">
                <input value={s.id} placeholder="name"
                  onChange={(e) => setServers(servers.map((x, j) => j === i ? { ...x, id: e.target.value } : x))}
                  className={`w-36 ${rowInputCls}`} />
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
          <Button size="sm" variant="secondary"
            onClick={() => setServers([...servers, { id: "", transport: "stdio", command: "", enabled: true }])}>
            Add server
          </Button>
          {mcpError && <p className="text-[13px] text-destructive">{mcpError}</p>}
          <p className="text-[11px] text-secondary">
            Written to .mcp.json in the current workspace (key: mcpServers). Disabled servers are omitted. Applies to new turns.
          </p>
        </section>
      )}

      {tab === "skills" && (
        <section className="space-y-1 mb-6 max-h-[320px] overflow-y-auto -mx-1 px-1">
          {skills.length === 0 && <p className="text-[13px] text-secondary">No skills found.</p>}
          {skills.map((sk) => (
            <div key={`${sk.scope}:${sk.id}`} className="flex items-center gap-3 min-h-[44px] px-2 rounded-[12px] hover-fade hover:bg-fill">
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-medium truncate">{sk.id}</div>
                <div className="text-[11px] text-secondary truncate">{sk.description}</div>
              </div>
              <span className="text-[11px] text-secondary shrink-0">{sk.scope}</span>
              <button onClick={() => void toggleSkill(sk)}
                className={`w-9 h-5 rounded-full relative transition-colors duration-100 cursor-pointer shrink-0
                  ${sk.enabled ? "bg-accent" : "bg-fill"}`}>
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all duration-100
                  ${sk.enabled ? "left-[18px]" : "left-0.5"}`} />
              </button>
            </div>
          ))}
          {skillsError && <p className="text-[13px] text-destructive px-2">{skillsError}</p>}
          <p className="text-[11px] text-secondary px-2 pt-1">
            From the Muse CLI (<span className="mono">muse skills</span>). Applies to new sessions.
          </p>
        </section>
      )}

      {tab === "about" && (
        <section className="space-y-2 mb-6">
          <p className="text-[13px] text-secondary">Muse Code App 0.1.0 · updates via GitHub Releases</p>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => void api.appUpdateCheck().then((r) => setUpdateStatus(r.status))}>
              Check for app updates
            </Button>
            {updateStatus && <span className="text-[13px] text-secondary">{updateStatus}</span>}
          </div>
        </section>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={() => void save()}>Save</Button>
      </div>
    </Dialog>
  );
}
