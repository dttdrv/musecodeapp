import { useState, type KeyboardEvent } from "react";
import { ArrowUp, Mic, Plus, Square, X, FolderGit2, Check } from "lucide-react";
import { useApp } from "../store";
import { api } from "../api";
import { Tooltip } from "./ui/Tooltip";
import { Popover } from "./ui/Popover";
import { ModelPicker } from "./ModelPicker";
import { EffortPicker, ModePicker } from "./ComposerControls";

function ProjectChip() {
  const settings = useApp((s) => s.settings);
  const projects = useApp((s) => s.projects);
  const selectProject = useApp((s) => s.selectProject);
  const addProjectFromPicker = useApp((s) => s.addProjectFromPicker);
  if (!settings) return null;
  const current = settings.workspace;
  const basename = current.replace(/\/+$/, "").split("/").pop() ?? current;
  return (
    <Popover align="start" side="up" trigger={
      <button className="flex items-center gap-1.5 rounded-full px-3 h-8 text-[13px] font-medium border border-divider hover-fade hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer max-w-[180px]">
        <FolderGit2 size={14} strokeWidth={1.5} className="text-secondary shrink-0" />
        <span className="truncate">{basename}</span>
      </button>
    }>
      {projects.map((p) => {
        const name = p.replace(/\/+$/, "").split("/").pop() ?? p;
        return (
          <button key={p} onClick={() => void selectProject(p)}
            className="w-full text-left h-9 px-3 rounded-[12px] text-[13px] font-medium hover-fade hover:bg-fill cursor-pointer flex items-center justify-between gap-2">
            <span className="truncate">{name}</span>
            {p === current && <Check size={13} strokeWidth={2} className="text-accent shrink-0" />}
          </button>
        );
      })}
      <button onClick={() => void addProjectFromPicker()}
        className="w-full text-left h-9 px-3 rounded-[12px] text-[13px] font-medium hover-fade hover:bg-fill cursor-pointer flex items-center gap-2 text-secondary">
        <Plus size={13} strokeWidth={1.5} /> Add folder…
      </button>
    </Popover>
  );
}

export function Composer({ value, onChange, listening, onMic }: {
  value: string;
  onChange: (v: string) => void;
  listening: boolean;
  onMic: () => void;
}) {
  const streaming = useApp((s) => s.streaming);
  const send = useApp((s) => s.send);
  const [images, setImages] = useState<string[]>([]);
  const canSend = (value.trim().length > 0 || images.length > 0) && !streaming;

  function submit(): void {
    if (!canSend) return;
    void send(value.trim() || "What is in this image?", images);
    onChange("");
    setImages([]);
  }
  function onKey(e: KeyboardEvent<HTMLTextAreaElement>): void {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
  }
  async function attach(): Promise<void> {
    const paths = await api.pickFiles();
    if (paths.length) setImages((xs) => [...xs, ...paths.filter((p) => !xs.includes(p))]);
  }

  return (
    <div className="w-full max-w-[768px] mx-auto rounded-[32px] bg-composer backdrop-blur-xl px-3 pt-4 pb-3 flex flex-col gap-2">
      {images.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-2 pop-in">
          {images.map((p) => (
            <span key={p} className="flex items-center gap-1.5 mono text-[11px] rounded-full bg-fill px-2.5 py-1">
              {p.split("/").pop()}
              <button onClick={() => setImages((xs) => xs.filter((x) => x !== p))}
                className="text-secondary hover:text-primary-text cursor-pointer">
                <X size={11} strokeWidth={2} />
              </button>
            </span>
          ))}
        </div>
      )}
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKey}
        rows={2}
        placeholder="Ask Muse Code…"
        className="w-full bg-transparent resize-none outline-none px-2 text-[18px] leading-[27px] placeholder:text-secondary"
      />
      <div className="flex items-center gap-1">
        <Tooltip label="Attach images">
          <button onClick={() => void attach()}
            className="w-8 h-8 grid place-items-center rounded-full border border-divider hover-fade hover:bg-black/5 dark:hover:bg-white/10 text-secondary cursor-pointer">
            <Plus size={16} strokeWidth={1.5} />
          </button>
        </Tooltip>
        <ProjectChip />
        <ModePicker />
        <div className="ml-auto flex items-center gap-2">
          <EffortPicker />
          <ModelPicker />
          <Tooltip label={listening ? "Stop listening" : "Voice input"}>
            <button onClick={onMic}
              className={`w-8 h-8 grid place-items-center rounded-full hover-fade cursor-pointer
                ${listening ? "bg-accent text-white" : "hover:bg-black/5 dark:hover:bg-white/10 text-secondary"}`}>
              <Mic size={16} strokeWidth={1.5} />
            </button>
          </Tooltip>
          <button onClick={submit} disabled={!canSend}
            className="w-8 h-8 grid place-items-center rounded-full press transition-colors duration-100 cursor-pointer
              bg-accent text-white disabled:bg-[#9FA4AB] disabled:dark:bg-[#666A72]">
            {streaming ? <Square size={12} strokeWidth={1.5} /> : <ArrowUp size={16} strokeWidth={2} />}
          </button>
        </div>
      </div>
    </div>
  );
}
