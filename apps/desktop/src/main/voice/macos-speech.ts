import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";

let child: ChildProcess | null = null;

export async function macSpeechStart(onTranscript: (t: { text: string; final: boolean }) => void): Promise<void> {
  const bin = join(__dirname, "macos-speech");
  if (!existsSync(bin)) throw new Error("voice helper not built yet");
  child = spawn(bin);
  const rl = createInterface({ input: child.stdout! });
  rl.on("line", (line) => {
    try {
      const j = JSON.parse(line);
      if (j.text) onTranscript({ text: j.text, final: !!j.final });
    } catch { /* ignore */ }
  });
  child.on("exit", () => { child = null; });
}

export async function macSpeechStop(): Promise<void> {
  child?.kill("SIGTERM");
  child = null;
}
