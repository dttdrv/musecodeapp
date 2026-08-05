import { type KeyboardEvent } from "react";
import { ArrowUp, Mic, Plus, Square } from "lucide-react";
import { useApp } from "../store";
import { Tooltip } from "./ui/Tooltip";
import { ModelPicker } from "./ModelPicker";
import { EffortPicker, ModePicker } from "./ComposerControls";

export function Composer({ value, onChange, listening, onMic }: {
  value: string;
  onChange: (v: string) => void;
  listening: boolean;
  onMic: () => void;
}) {
  const streaming = useApp((s) => s.streaming);
  const send = useApp((s) => s.send);
  const canSend = value.trim().length > 0 && !streaming;

  function submit(): void {
    if (!canSend) return;
    void send(value.trim());
    onChange("");
  }
  function onKey(e: KeyboardEvent<HTMLTextAreaElement>): void {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
  }

  return (
    <div className="w-full max-w-[768px] mx-auto rounded-[32px] bg-composer backdrop-blur-xl px-3 pt-4 pb-3 flex flex-col gap-2">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKey}
        rows={2}
        placeholder="Ask Muse Code…"
        className="w-full bg-transparent resize-none outline-none px-2 text-[18px] leading-[27px] placeholder:text-secondary"
      />
      <div className="flex items-center gap-1">
        <Tooltip label="Attachments (soon)">
          <button className="w-8 h-8 grid place-items-center rounded-full border border-divider hover-fade hover:bg-black/5 dark:hover:bg-white/10 text-secondary cursor-pointer">
            <Plus size={16} strokeWidth={1.5} />
          </button>
        </Tooltip>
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
