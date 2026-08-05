import { useState } from "react";
import { Button } from "./ui/Button";
import { useApp } from "../store";
import { api } from "../api";
import type { ApprovalMode, ProviderMode, ReasoningEffort } from "@muse/protocol";

const EFFORTS: ReasoningEffort[] = ["none", "minimal", "low", "medium", "high", "xhigh", "ultra"];
const APPROVAL_MODES: { id: ApprovalMode; label: string }[] = [
  { id: "on-request", label: "Supervised (default)" },
  { id: "never", label: "Bypass permissions" },
];
const inputCls = "w-full rounded-card bg-fill px-3 h-10 text-[13px] outline-none mono";

function Pill({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className={`rounded-full px-3.5 h-8 text-[12px] font-medium press cursor-pointer
        ${active ? "bg-[#111112] text-[#F2F4F6] dark:bg-[#F2F4F6] dark:text-[#111112]" : "bg-fill text-secondary"}`}>
      {label}
    </button>
  );
}

export function SettingsView() {
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);
  if (!settings) return null;

  const save = (patch: Partial<typeof settings>) => void saveSettings({ ...settings, ...patch });
  const setProvider = (provider: ProviderMode) => save({ provider });

  return (
    <div className="flex-1 flex flex-col h-full min-w-0">
      <div className="h-[52px] shrink-0" style={{ WebkitAppRegion: "drag" } as any} />
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[768px] mx-auto px-6 pb-16">
          <h1 className="text-[24px] font-medium mb-6">Settings</h1>

          <section className="space-y-2 mb-8">
            <h3 className="text-[13px] font-semibold text-secondary">Provider</h3>
            <div className="flex gap-2 flex-wrap">
              {(["meta", "openrouter", "echo"] as const).map((p) => (
                <Pill key={p} active={settings.provider === p} onClick={() => setProvider(p)}
                  label={p === "meta" ? "Meta (pay-as-you-go)" : p === "openrouter" ? "OpenRouter (free test)" : "Echo (offline)"} />
              ))}
            </div>
            {settings.provider === "openrouter" && (
              <input
                type="password"
                placeholder="OpenRouter API key (sk-or-…)"
                defaultValue={settings.openrouterKey ?? ""}
                onChange={(e) => save({ openrouterKey: e.target.value })}
                className={inputCls}
              />
            )}
            {settings.provider === "meta" && (
              <p className="text-[13px] text-secondary">
                Uses your Meta login from the Muse CLI. Pay-as-you-go is managed at dev.meta.ai.
                Contributor models (…-contributor) share data to improve Meta products at lower pricing.
              </p>
            )}
          </section>

          <section className="space-y-2 mb-8">
            <h3 className="text-[13px] font-semibold text-secondary">Workspace</h3>
            <input
              value={settings.workspace}
              onChange={(e) => save({ workspace: e.target.value })}
              className={inputCls}
            />
          </section>

          <section className="space-y-2 mb-8">
            <h3 className="text-[13px] font-semibold text-secondary">Reasoning effort</h3>
            <div className="flex gap-1.5 flex-wrap">
              {EFFORTS.map((e) => (
                <Pill key={e} active={(settings.effort ?? "high") === e} onClick={() => save({ effort: e })} label={e} />
              ))}
            </div>
          </section>

          <section className="space-y-2 mb-8">
            <h3 className="text-[13px] font-semibold text-secondary">Tool approvals</h3>
            <div className="flex gap-1.5 flex-wrap">
              {APPROVAL_MODES.map((m) => (
                <Pill key={m.id} active={(settings.approvalMode ?? "on-request") === m.id}
                  onClick={() => save({ approvalMode: m.id })} label={m.label} />
              ))}
            </div>
            <label className="flex items-center gap-2 text-[13px] pt-1 cursor-pointer">
              <input type="checkbox"
                checked={settings.yolo ?? false}
                onChange={(e) => save({ yolo: e.target.checked })}
                className="accent-[#1793FF]" />
              YOLO — disable approvals <em>and</em> sandboxing for this workspace
            </label>
          </section>

          <section className="space-y-2 mb-8">
            <h3 className="text-[13px] font-semibold text-secondary">About</h3>
            <p className="text-[13px] text-secondary">Muse Code App 0.1.0 · wraps the Muse CLI · updates via GitHub Releases</p>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => void api.appUpdateCheck().then((r) => setUpdateStatus(r.status))}>
                Check for app updates
              </Button>
              {updateStatus && <span className="text-[13px] text-secondary">{updateStatus}</span>}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
