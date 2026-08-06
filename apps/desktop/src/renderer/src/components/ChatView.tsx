import { useEffect, useState } from "react";
import { GitBranch } from "lucide-react";
import { useApp } from "../store";
import { api } from "../api";
import { MessageList } from "./MessageList";
import { EmptyState } from "./EmptyState";
import { Composer } from "./Composer";
import { PaymentBanner } from "./PaymentBanner";
import { UpdateNag } from "./UpdateNag";
import { GitPanel } from "./GitPanel";
import { clsx } from "./ui/clsx";

export function ChatView() {
  const hasTurns = useApp((s) => s.turns.length > 0);
  const [composerText, setComposerText] = useState("");
  const [listening, setListening] = useState(false);
  const [gitOpen, setGitOpen] = useState(false);

  useEffect(() => api.onVoiceTranscript(({ text, final }) => {
    setComposerText(text);
    if (final) setListening(false);
  }), []);

  async function toggleMic(): Promise<void> {
    try {
      if (listening) { await api.voiceStop(); setListening(false); }
      else { await api.voiceStart(); setListening(true); }
    } catch {
      setListening(false); // voice helper not available yet
    }
  }

  const composer = (
    <Composer value={composerText} onChange={setComposerText} listening={listening} onMic={() => void toggleMic()} />
  );

  return (
    <div className="flex-1 flex h-full min-w-0">
      <div className="flex-1 flex flex-col h-full min-w-0 relative">
        <div className="h-[52px] shrink-0 flex items-center justify-end px-4" style={{ WebkitAppRegion: "drag" } as any}>
          <button onClick={() => setGitOpen((o) => !o)} title="Git"
            style={{ WebkitAppRegion: "no-drag" } as any}
            className={clsx("w-8 h-8 grid place-items-center rounded-full hover-fade cursor-pointer",
              gitOpen ? "bg-selected text-primary-text" : "hover:bg-black/5 dark:hover:bg-white/10 text-secondary")}>
            <GitBranch size={16} strokeWidth={1.5} />
          </button>
        </div>
        <PaymentBanner />
        <UpdateNag />
        {hasTurns ? (
          <>
            <MessageList />
            <div className="px-4 pb-4">{composer}</div>
          </>
        ) : (
          <EmptyState composer={composer} />
        )}
      </div>
      {gitOpen && <GitPanel onClose={() => setGitOpen(false)} />}
    </div>
  );
}
