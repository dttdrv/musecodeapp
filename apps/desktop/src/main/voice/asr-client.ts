// Voice input. Strategy: Meta shortwave duplex ASR if usable outside the TUI
// (pending protocol spike), otherwise macOS SFSpeechRecognizer helper.
// Until the helper binary is compiled into the bundle, voice no-ops cleanly.
import { macSpeechStart, macSpeechStop } from "./macos-speech.js";

type TranscriptCb = (t: { text: string; final: boolean }) => void;

export async function voiceStart(cb: TranscriptCb): Promise<void> {
  return macSpeechStart(cb);
}

export async function voiceStop(): Promise<void> {
  return macSpeechStop();
}
