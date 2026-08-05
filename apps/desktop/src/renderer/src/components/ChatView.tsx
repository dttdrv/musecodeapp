import { useEffect, useState } from "react";
import { useApp } from "../store";
import { api } from "../api";
import { MessageList } from "./MessageList";
import { EmptyState } from "./EmptyState";
import { Composer } from "./Composer";
import { PaymentBanner } from "./PaymentBanner";
import { UpdateNag } from "./UpdateNag";
import { TierBadge } from "./TierBadge";
import { ModelPicker } from "./ModelPicker";

export function ChatView() {
  const hasTurns = useApp((s) => s.turns.length > 0);
  const [composerText, setComposerText] = useState("");
  const [listening, setListening] = useState(false);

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

  return (
    <div className="flex-1 flex flex-col h-full min-w-0">
      <header className="h-[52px] shrink-0 flex items-center gap-3 px-4 border-b border-divider"
        style={{ WebkitAppRegion: "drag" } as any}>
        <div style={{ WebkitAppRegion: "no-drag" } as any} className="flex items-center gap-3 ml-auto">
          <TierBadge />
          <ModelPicker />
        </div>
      </header>
      <PaymentBanner />
      <UpdateNag />
      {hasTurns ? <MessageList /> : <EmptyState />}
      <Composer value={composerText} onChange={setComposerText} listening={listening} onMic={() => void toggleMic()} />
    </div>
  );
}
