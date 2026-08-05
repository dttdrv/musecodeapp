import { type KeyboardEvent } from "react";
import { ArrowUp, Mic, Plus, Square } from "lucide-react";
import { useApp } from "../store";
import { Tooltip } from "./ui/Tooltip";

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
    <div className="px-4 pb-4">
      <div className="max-w-[768px] mx-auto rounded-card bg-fill flex items-end gap-1 p-2">
        <Tooltip label="Attachments (soon)">
          <button className="h-9 w-9 grid place-items-center rounded-full hover-fade hover:bg-black/5 dark:hover:bg-white/10 text-secondary cursor-pointer">
            <Plus size={18} strokeWidth={1.5} />
          </button>
        </Tooltip>
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKey}
          rows={1}
          placeholder="Ask Muse Code anything…"
          className="flex-1 bg-transparent resize-none outline-none px-2 py-2 text-[15px] font-medium placeholder:text-secondary"
        />
        <Tooltip label={listening ? "Stop listening" : "Voice input"}>
          <button onClick={onMic}
            className={`h-9 w-9 grid place-items-center rounded-full hover-fade cursor-pointer
              ${listening ? "meta-ring text-white" : "hover:bg-black/5 dark:hover:bg-white/10 text-secondary"}`}>
            <Mic size={18} strokeWidth={1.5} />
          </button>
        </Tooltip>
        <button onClick={submit} disabled={!canSend}
          className="h-9 w-9 grid place-items-center rounded-full press transition-colors duration-100 cursor-pointer
            bg-accent text-[#F2F4F6] disabled:bg-[#9FA4AB] disabled:dark:bg-[#666A72]">
          {streaming ? <Square size={14} strokeWidth={1.5} /> : <ArrowUp size={18} strokeWidth={1.5} />}
        </button>
      </div>
    </div>
  );
}
