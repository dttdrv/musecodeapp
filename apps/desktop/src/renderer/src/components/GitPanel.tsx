import { useEffect, useState } from "react";
import { GitBranch, FolderGit2, RefreshCw, X } from "lucide-react";
import { useApp } from "../store";
import { api } from "../api";
import type { GitStatus } from "@muse/protocol";

const STATUS_LABEL: Record<string, string> = {
  M: "modified", A: "added", D: "deleted", R: "renamed", "?": "untracked", "??": "untracked",
};

export function GitPanel({ onClose }: { onClose: () => void }) {
  const workspace = useApp((s) => s.settings?.workspace);
  const streaming = useApp((s) => s.streaming);
  const [git, setGit] = useState<GitStatus | null>(null);

  useEffect(() => {
    if (workspace) void api.gitStatus(workspace).then(setGit).catch(() => setGit(null));
  }, [workspace, streaming]); // refresh when a turn finishes

  return (
    <div className="w-[300px] shrink-0 h-full flex flex-col border-l border-divider pop-in">
      <div className="h-[52px] shrink-0 flex items-center justify-between px-4" style={{ WebkitAppRegion: "drag" } as any}>
        <span className="text-[13px] font-medium">Git</span>
        <div className="flex items-center gap-1" style={{ WebkitAppRegion: "no-drag" } as any}>
          <button onClick={() => workspace && void api.gitStatus(workspace).then(setGit)}
            className="w-7 h-7 grid place-items-center rounded-full hover-fade hover:bg-black/5 dark:hover:bg-white/10 text-secondary cursor-pointer">
            <RefreshCw size={13} strokeWidth={1.5} />
          </button>
          <button onClick={onClose}
            className="w-7 h-7 grid place-items-center rounded-full hover-fade hover:bg-black/5 dark:hover:bg-white/10 text-secondary cursor-pointer">
            <X size={14} strokeWidth={1.5} />
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-6">
        {!git && <p className="text-[13px] text-secondary">Not a git repository.</p>}
        {git && (
          <>
            <div>
              <p className="meta-status mb-2">Branch</p>
              <div className="flex items-center gap-2 text-[14px]">
                <GitBranch size={14} strokeWidth={1.5} className="text-secondary" />
                <span className="mono text-[13px]">{git.branch ?? "—"}</span>
              </div>
            </div>
            <div>
              <p className="meta-status mb-2">Changed files ({git.changed.length})</p>
              {git.changed.length === 0 && <p className="text-[13px] text-secondary">Working tree clean.</p>}
              <div className="space-y-0.5">
                {git.changed.map((f) => (
                  <div key={f.path + f.status} className="flex items-center gap-2.5 py-1">
                    <span className={`mono text-[11px] w-4 shrink-0 ${f.status.includes("?") ? "text-accent" : f.status.includes("D") ? "text-destructive" : "text-secondary"}`}>
                      {f.status.slice(0, 1)}
                    </span>
                    <span className="mono text-[12px] truncate" title={f.path}>{f.path}</span>
                    <span className="ml-auto text-[10px] text-secondary shrink-0">{STATUS_LABEL[f.status] ?? f.status}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="meta-status mb-2">Worktrees ({git.worktrees.length})</p>
              <div className="space-y-0.5">
                {git.worktrees.map((w) => (
                  <div key={w.path} className="flex items-center gap-2.5 py-1">
                    <FolderGit2 size={13} strokeWidth={1.5} className="text-secondary shrink-0" />
                    <span className="mono text-[12px] truncate" title={w.path}>
                      {w.path.replace(/\/+$/, "").split("/").pop()}
                    </span>
                    <span className="ml-auto mono text-[11px] text-secondary shrink-0">{w.branch ?? "detached"}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
