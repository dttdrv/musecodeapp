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

  const composer = (
    <Composer value={composerText} onChange={setComposerText} listening={listening} onMic={() => void toggleMic()} />
  );

  return (
    <div className="flex-1 flex flex-col h-full min-w-0 relative">
      <div className="absolute top-3 right-4 z-10 flex items-center gap-3"
        style={{ WebkitAppRegion: "no-drag" } as any}>
        <TierBadge />
        <ModelPicker />
      </div>
      <div className="h-[52px] shrink-0" style={{ WebkitAppRegion: "drag" } as any} />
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
  );
}
