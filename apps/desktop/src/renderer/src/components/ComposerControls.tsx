import { ChevronDown, Gauge, ShieldCheck } from "lucide-react";
import { Popover } from "./ui/Popover";
import { useApp } from "../store";
import type { AppSettings, ApprovalMode, ReasoningEffort } from "@muse/protocol";

const EFFORTS: ReasoningEffort[] = ["none", "minimal", "low", "medium", "high", "xhigh", "ultra"];

const MODES: { id: ApprovalMode; label: string; hint: string }[] = [
  { id: "on-request", label: "Supervised", hint: "Approves sensitive tool calls (default)" },
  { id: "untrusted", label: "Untrusted", hint: "Asks before every tool call" },
  { id: "never", label: "Bypass permissions", hint: "Never asks — tools run immediately" },
];

function Chip({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <button className="flex items-center gap-1.5 rounded-full px-3 h-8 text-[13px] font-medium border border-divider hover-fade hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer">
      {icon}
      {label}
      <ChevronDown size={14} strokeWidth={1.5} className="text-secondary" />
    </button>
  );
}

export function EffortPicker() {
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  if (!settings || settings.provider === "echo") return null;
  const current = settings.effort ?? "high";
  return (
    <Popover align="start" side="up" trigger={<Chip icon={<Gauge size={14} strokeWidth={1.5} className="text-secondary" />} label={current} />}>
      {EFFORTS.map((e) => (
        <button key={e}
          onClick={() => void saveSettings({ ...settings, effort: e })}
          className="w-full text-left h-9 px-3 rounded-[12px] text-[13px] font-medium hover-fade hover:bg-fill cursor-pointer flex items-center justify-between">
          {e}
          {e === current && <span className="text-accent">●</span>}
        </button>
      ))}
    </Popover>
  );
}

export function ModePicker() {
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  if (!settings) return null;
  const current = settings.approvalMode ?? "on-request";
  const currentLabel = MODES.find((m) => m.id === current)?.label ?? current;
  return (
    <Popover align="start" side="up" trigger={
      <Chip icon={<ShieldCheck size={14} strokeWidth={1.5} className="text-secondary" />} label={currentLabel} />
    }>
      {MODES.map((m) => (
        <button key={m.id}
          onClick={() => void saveSettings({ ...settings, approvalMode: m.id } as AppSettings)}
          className="w-full text-left min-h-[44px] px-3 py-1.5 rounded-[12px] hover-fade hover:bg-fill cursor-pointer">
          <div className="text-[13px] font-medium flex items-center justify-between">
            {m.label}
            {m.id === current && <span className="text-accent">●</span>}
          </div>
          <div className="text-[11px] text-secondary">{m.hint}</div>
        </button>
      ))}
    </Popover>
  );
}
