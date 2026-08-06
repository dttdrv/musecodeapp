import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft, Bot, Cog, CreditCard, FolderGit2, Gauge, Info, RefreshCw,
  ShieldCheck, Wrench,
} from "lucide-react";
import { Button } from "./ui/Button";
import { ModelPicker } from "./ModelPicker";
import { useApp } from "../store";
import { api } from "../api";
import type { ApprovalMode, ProviderMode, ReasoningEffort } from "@muse/protocol";

const EFFORTS: ReasoningEffort[] = ["none", "minimal", "low", "medium", "high", "xhigh", "ultra"];
const APPROVAL_MODES: { id: ApprovalMode; label: string }[] = [
  { id: "on-request", label: "Supervised (default)" },
  { id: "never", label: "Bypass permissions" },
];
const NETWORK_MODES = [
  { id: "proxy-only", label: "Proxy only (default)" },
  { id: "restricted", label: "Restricted" },
  { id: "enabled", label: "Enabled" },
] as const;
const WORKTREE_MODES = [
  { id: "off", label: "Off (default)" },
  { id: "create", label: "Create per session" },
  { id: "existing", label: "Use existing" },
] as const;
const inputCls = "w-full rounded-card bg-fill px-3 h-10 text-[13px] outline-none mono";

const NAV = [
  { id: "model", label: "Model", icon: Bot },
  { id: "generation", label: "Generation", icon: Gauge },
  { id: "safety", label: "Permissions & safety", icon: ShieldCheck },
  { id: "tools", label: "Tools", icon: Wrench },
  { id: "worktrees", label: "Git worktrees", icon: FolderGit2 },
  { id: "provider", label: "Provider", icon: Cog },
  { id: "billing", label: "Usage & billing", icon: CreditCard },
  { id: "updates", label: "CLI & updates", icon: RefreshCw },
  { id: "about", label: "About", icon: Info },
] as const;

function Pill({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className={`rounded-full px-3.5 h-8 text-[12px] font-medium press cursor-pointer
        ${active ? "bg-[#111112] text-[#F2F4F6] dark:bg-[#F2F4F6] dark:text-[#111112]" : "bg-fill text-secondary"}`}>
      {label}
    </button>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className={`w-10 h-6 rounded-full p-0.5 transition-colors duration-150 cursor-pointer shrink-0
        ${checked ? "bg-accent" : "bg-fill"}`}>
      <span className={`block w-5 h-5 rounded-full bg-white shadow transition-transform duration-150
        ${checked ? "translate-x-4" : "translate-x-0"}`} />
    </button>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={`settings-${id}`} className="mb-8 scroll-mt-4">
      <h3 className="text-[13px] font-semibold text-secondary mb-2">{title}</h3>
      <div className="rounded-card border border-divider divide-y divide-[var(--divider)]">{children}</div>
    </section>
  );
}

function Row({ label, hint, control }: { label: string; hint?: string; control?: ReactNode }) {
  return (
    <div className="flex items-center gap-4 px-4 py-3">
      <div className="flex-1 min-w-0">
        <div className="text-[13px] font-medium">{label}</div>
        {hint && <div className="text-[12px] text-secondary mt-0.5">{hint}</div>}
      </div>
      {control}
    </div>
  );
}

function NumberField({ value, placeholder, onCommit }: { value: number | undefined; placeholder: string; onCommit: (v: number | undefined) => void }) {
  return (
    <input
      type="number" min={0} placeholder={placeholder}
      defaultValue={value ?? ""}
      key={value ?? "unset"}
      onBlur={(e) => {
        const n = e.target.value === "" ? undefined : Math.max(0, Math.floor(Number(e.target.value)));
        if (n !== value) onCommit(n);
      }}
      className="w-28 rounded-card bg-fill px-3 h-8 text-[13px] outline-none mono text-right"
    />
  );
}

export function SettingsView() {
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  const setView = useApp((s) => s.setView);
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);
  const [cliVersion, setCliVersion] = useState<string>("…");
  const [cliUpdate, setCliUpdate] = useState<string | null>(null);

  useEffect(() => {
    api.cliVersion().then(setCliVersion).catch(() => setCliVersion("unknown"));
  }, []);

  if (!settings) return null;
  const save = (patch: Partial<typeof settings>) => void saveSettings({ ...settings, ...patch });
  const setProvider = (provider: ProviderMode) => save({ provider });
  const scrollTo = (id: string) =>
    document.getElementById(`settings-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="flex-1 flex h-full min-w-0">
      <div className="w-[220px] shrink-0 flex flex-col border-r border-divider">
        <div className="h-[52px] shrink-0" style={{ WebkitAppRegion: "drag" } as any} />
        <div className="flex-1 overflow-y-auto px-3 pb-4">
          <button onClick={() => setView("chat")}
            className="flex items-center gap-2 text-[13px] text-secondary hover-fade hover:text-primary-text mb-3 px-2 py-1 cursor-pointer">
            <ArrowLeft size={14} strokeWidth={1.5} /> Back to app
          </button>
          {NAV.map((n) => (
            <button key={n.id} onClick={() => scrollTo(n.id)}
              className="w-full flex items-center gap-2.5 px-2.5 h-9 rounded-[10px] text-[13px] text-secondary hover-fade hover:bg-fill hover:text-primary-text cursor-pointer">
              <n.icon size={15} strokeWidth={1.5} /> {n.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <div className="h-[52px] shrink-0" style={{ WebkitAppRegion: "drag" } as any} />
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-[720px] mx-auto px-6 pb-16">
            <h1 className="text-[24px] font-medium mb-6">Settings</h1>

            <Section id="model" title="Model">
              <Row label="Default model" hint="Used for new sessions; can be overridden per chat from the composer."
                control={<ModelPicker />} />
              <Row label="Reasoning effort" hint="How hard the model thinks before answering."
                control={
                  <div className="flex gap-1.5 flex-wrap justify-end">
                    {EFFORTS.map((e) => (
                      <Pill key={e} active={(settings.effort ?? "high") === e} onClick={() => save({ effort: e })} label={e} />
                    ))}
                  </div>
                } />
            </Section>

            {settings.provider === "echo" && (
              <p className="text-[12px] text-secondary -mt-4 mb-8">
                Echo is offline — model, generation and safety flags below apply to Meta/OpenRouter sessions.
              </p>
            )}

            <Section id="generation" title="Generation">
              <Row label="Parallel tool calls" hint="Let the model run multiple tools at once."
                control={<Toggle checked={settings.parallelToolCalls ?? true}
                  onChange={(v) => save({ parallelToolCalls: v })} />} />
              <Row label="Max model steps" hint="Stop the run after this many model calls (empty = CLI default)."
                control={<NumberField value={settings.maxModelSteps} placeholder="default"
                  onCommit={(v) => save({ maxModelSteps: v })} />} />
              <Row label="Max tool output (KB)" hint="Truncate individual tool results beyond this size."
                control={<NumberField value={settings.maxToolOutputKb} placeholder="default"
                  onCommit={(v) => save({ maxToolOutputKb: v })} />} />
            </Section>

            <Section id="safety" title="Permissions & safety">
              <Row label="Approval policy" hint="Supervised asks before running tools; Bypass runs everything."
                control={
                  <div className="flex gap-1.5 flex-wrap justify-end">
                    {APPROVAL_MODES.map((m) => (
                      <Pill key={m.id} active={(settings.approvalMode ?? "on-request") === m.id}
                        onClick={() => save({ approvalMode: m.id })} label={m.label} />
                    ))}
                  </div>
                } />
              <Row label="Sandbox" hint="Isolate tool execution from the rest of your system."
                control={<Toggle checked={!(settings.disableSandbox ?? false)}
                  onChange={(v) => save({ disableSandbox: !v })} />} />
              <Row label="Sandbox network" hint="Network access allowed inside the sandbox."
                control={
                  <div className="flex gap-1.5 flex-wrap justify-end">
                    {NETWORK_MODES.map((m) => (
                      <Pill key={m.id} active={(settings.sandboxNetwork ?? "proxy-only") === m.id}
                        onClick={() => save({ sandboxNetwork: m.id })} label={m.label} />
                    ))}
                  </div>
                } />
              <Row label="Read-only" hint="Forbid the agent from writing files."
                control={<Toggle checked={settings.disableWrite ?? false}
                  onChange={(v) => save({ disableWrite: v })} />} />
              <Row label="Disable shell" hint="Remove the shell tool entirely."
                control={<Toggle checked={settings.disableShell ?? false}
                  onChange={(v) => save({ disableShell: v })} />} />
              <Row label="Full access (YOLO)" hint="Disable approvals and sandboxing. Significantly increases the risk of data loss or unexpected behavior — trusted workspaces only."
                control={<Toggle checked={settings.yolo ?? false}
                  onChange={(v) => save({ yolo: v })} />} />
            </Section>

            <Section id="tools" title="Tools">
              <Row label="Web tools" hint="Allow web search and fetch during runs."
                control={<Toggle checked={!(settings.disableWebTools ?? false)}
                  onChange={(v) => save({ disableWebTools: !v })} />} />
            </Section>

            <Section id="worktrees" title="Git worktrees">
              <Row label="Worktree mode" hint="Run sessions in a separate git worktree."
                control={
                  <div className="flex gap-1.5 flex-wrap justify-end">
                    {WORKTREE_MODES.map((m) => (
                      <Pill key={m.id} active={(settings.worktreeMode ?? "off") === m.id}
                        onClick={() => save({ worktreeMode: m.id })} label={m.label} />
                    ))}
                  </div>
                } />
              {(settings.worktreeMode ?? "off") !== "off" && (
                <Row label="Base ref" hint="Branch or commit new worktrees are created from."
                  control={
                    <input defaultValue={settings.worktreeBase ?? ""} key={settings.worktreeBase ?? ""}
                      placeholder="e.g. main" onBlur={(e) => save({ worktreeBase: e.target.value || undefined })}
                      className="w-40 rounded-card bg-fill px-3 h-8 text-[13px] outline-none mono" />
                  } />
              )}
            </Section>

            <Section id="provider" title="Provider">
              <div className="px-4 py-3 space-y-2">
                <div className="flex gap-2 flex-wrap">
                  {(["meta", "openrouter", "echo"] as const).map((p) => (
                    <Pill key={p} active={settings.provider === p} onClick={() => setProvider(p)}
                      label={p === "meta" ? "Meta (pay-as-you-go)" : p === "openrouter" ? "OpenRouter (free test)" : "Echo (offline)"} />
                  ))}
                </div>
                {settings.provider === "openrouter" && (
                  <input type="password" placeholder="OpenRouter API key (sk-or-…)"
                    defaultValue={settings.openrouterKey ?? ""}
                    onChange={(e) => save({ openrouterKey: e.target.value })}
                    className={inputCls} />
                )}
                {settings.provider === "meta" && (
                  <p className="text-[13px] text-secondary">
                    Uses your Meta login from the Muse CLI — run <code className="mono">muse auth login</code> in a terminal if you haven't.
                  </p>
                )}
                {settings.provider === "echo" && (
                  <p className="text-[13px] text-secondary">
                    Offline test provider — echoes your input, no model calls, no cost.
                  </p>
                )}
                <div className="pt-1">
                  <div className="text-[13px] font-medium mb-1">Default workspace</div>
                  <div className="text-[12px] text-secondary mb-2">Folder new chats open in.</div>
                  <input value={settings.workspace} onChange={(e) => save({ workspace: e.target.value })} className={inputCls} />
                </div>
              </div>
            </Section>

            <Section id="billing" title="Usage & billing">
              <Row label="Credits balance" hint="Pay-as-you-go credits are managed on the web."
                control={<Button size="sm" variant="secondary"
                  onClick={() => void api.openExternal("https://dev.meta.ai")}>View billing</Button>} />
              <Row label="Contributor tier" hint="Models ending in -contributor are ~12x cheaper; prompts are used to improve Meta products. Pick them from the model menu."
                control={<Button size="sm" variant="secondary"
                  onClick={() => void api.openExternal("https://dev.meta.ai")}>Learn more</Button>} />
            </Section>

            <Section id="updates" title="CLI & updates">
              <Row label="Muse CLI" hint={cliVersion}
                control={<Button size="sm" variant="secondary"
                  onClick={() => void api.channelStatus().then((r) =>
                    setCliUpdate(r.updateAvailable ? `Update available: ${r.version}` : `Up to date (${r.installedVersion})`))}>
                  Check CLI update
                </Button>} />
              {cliUpdate && (
                <div className="px-4 py-2 text-[12px] text-secondary flex items-center gap-2">
                  <span>{cliUpdate}</span>
                  {cliUpdate.startsWith("Update available") && (
                    <button className="text-accent hover:underline cursor-pointer"
                      onClick={() => { setCliUpdate("Updating CLI…"); void api.checkCliUpdate().then((r) => setCliUpdate(r.updateAvailable ? "Update failed — try again" : `Updated to ${r.installedVersion}`)); }}>
                      Update now
                    </button>
                  )}
                </div>
              )}
              <Row label="Muse Code App" hint="Version 0.1.0 · updates via GitHub Releases"
                control={<Button size="sm" variant="secondary"
                  onClick={() => void api.appUpdateCheck().then((r) => setUpdateStatus(r.status))}>
                  Check for app updates
                </Button>} />
              {updateStatus && <div className="px-4 py-2 text-[12px] text-secondary">{updateStatus}</div>}
            </Section>

            <Section id="about" title="About">
              <div className="px-4 py-3 text-[13px] text-secondary space-y-1">
                <p>Muse Code App 0.1.0 — the official desktop app for Muse Code.</p>
                <p>Wraps the Muse CLI ({cliVersion}). macOS, Apple Silicon & Intel.</p>
                <p>
                  <button className="text-accent hover:underline cursor-pointer"
                    onClick={() => void api.openExternal("https://dev.meta.ai")}>Billing & credits</button>
                  {" · "}
                  <button className="text-accent hover:underline cursor-pointer"
                    onClick={() => void api.openExternal("https://www.meta.ai")}>meta.ai</button>
                </p>
              </div>
            </Section>
          </div>
        </div>
      </div>
    </div>
  );
}
