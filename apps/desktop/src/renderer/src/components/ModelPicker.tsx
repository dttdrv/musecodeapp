import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Popover } from "./ui/Popover";
import { useApp } from "../store";
import { api } from "../api";
import type { ModelRow } from "@muse/protocol";

// Models the Muse CLI presents for the meta provider (fallback when the live
// catalog fetch fails — e.g. billing not enabled or offline).
const META_FALLBACK: ModelRow[] = [
  { id: "muse-spark-1.2", label: "Spark 1.2", contributor: false },
  { id: "muse-spark-1.2-contributor", label: "Spark 1.2 Contributor", contributor: true },
];

export function ModelPicker() {
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  const [models, setModels] = useState<ModelRow[]>([]);

  useEffect(() => {
    if (settings?.provider === "echo") { setModels([]); return; }
    api.listModels()
      .then((rows) => setModels(rows.length > 0 ? rows : settings?.provider === "meta" ? META_FALLBACK : []))
      .catch(() => setModels(settings?.provider === "meta" ? META_FALLBACK : []));
  }, [settings?.provider]);

  if (!settings) return null;
  if (settings.provider === "echo") {
    return (
      <span className="flex items-center gap-1 rounded-full px-3 h-8 text-[13px] font-medium border border-divider text-secondary">
        echo · offline
      </span>
    );
  }
  if (models.length === 0) return null;
  const current = settings.model ?? models[0]?.id;
  // Labels: live catalog first, then the known CLI models (covers contributor
  // when the account catalog doesn't list it).
  const labelOf = (id: string) =>
    [...models, ...META_FALLBACK].find((m) => m.id === id)?.label ?? id;
  return (
    <Popover align="end" side="up" trigger={
      <button className="flex items-center gap-1 rounded-full px-3 h-8 text-[13px] font-medium border border-divider hover-fade hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer">
        {labelOf(current)}
        <ChevronDown size={14} strokeWidth={1.5} />
      </button>
    }>
      {models.map((m) => (
        <button key={m.id}
          onClick={() => void saveSettings({ ...settings, model: m.id })}
          className="w-full text-left min-h-[44px] px-3 py-1.5 rounded-[12px] hover-fade hover:bg-fill cursor-pointer">
          <div className="text-[13px] font-medium">{m.label}</div>
          <div className="text-[11px] text-secondary">
            {settings.provider === "openrouter"
              ? "Free OpenRouter test model"
              : m.contributor
                ? "Contributor pricing · used to improve Meta products"
                : "Standard · not used for training"}
          </div>
        </button>
      ))}
    </Popover>
  );
}
