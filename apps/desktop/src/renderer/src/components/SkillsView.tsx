import { useEffect, useState } from "react";
import { api } from "../api";
import type { SkillInfo } from "@muse/protocol";

export function SkillsView() {
  const [skills, setSkills] = useState<SkillInfo[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { api.skillsList().then(setSkills).catch(() => setSkills([])); }, []);

  async function toggle(sk: SkillInfo): Promise<void> {
    const next = !sk.enabled;
    const r = await api.setSkillEnabled(sk.id, sk.scope, next);
    if (r.ok) {
      setSkills((xs) => xs.map((x) => x.id === sk.id ? { ...x, enabled: next } : x));
      setError(null);
    } else {
      setError(r.error ?? "failed");
    }
  }

  return (
    <div className="flex-1 flex flex-col h-full min-w-0">
      <div className="h-[52px] shrink-0" style={{ WebkitAppRegion: "drag" } as any} />
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[768px] mx-auto px-6 pb-16">
          <h1 className="text-[24px] font-medium mb-1">Skills</h1>
          <p className="text-[13px] text-secondary mb-6">
            From the Muse CLI (<span className="mono">muse skills</span>). Toggles apply to new sessions.
          </p>
          <div className="space-y-1">
            {skills.length === 0 && <p className="text-[13px] text-secondary">No skills found.</p>}
            {skills.map((sk) => (
              <div key={`${sk.scope}:${sk.id}`} className="flex items-center gap-3 min-h-[52px] px-3 rounded-[12px] hover-fade hover:bg-fill">
                <div className="flex-1 min-w-0">
                  <div className="text-[14px] font-medium truncate">{sk.id}</div>
                  <div className="text-[12px] text-secondary truncate">{sk.description}</div>
                </div>
                <span className="text-[11px] text-secondary shrink-0">{sk.scope}</span>
                <button onClick={() => void toggle(sk)} aria-label={`Toggle ${sk.id}`}
                  className={`w-9 h-5 rounded-full relative transition-colors duration-100 cursor-pointer shrink-0
                    ${sk.enabled ? "bg-accent" : "bg-fill"}`}>
                  <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all duration-100
                    ${sk.enabled ? "left-[18px]" : "left-0.5"}`} />
                </button>
              </div>
            ))}
          </div>
          {error && <p className="text-[13px] text-destructive mt-2">{error}</p>}
        </div>
      </div>
    </div>
  );
}
