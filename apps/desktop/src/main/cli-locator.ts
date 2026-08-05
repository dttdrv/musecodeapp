import { access } from "node:fs/promises";
import { delimiter, join } from "node:path";
import { homedir } from "node:os";

export class MuseNotFoundError extends Error {
  constructor() {
    super("Muse Code CLI not found. Install: curl -fsSL https://dev.meta.ai/install.sh | bash");
  }
}

export async function locateMuse(): Promise<string> {
  const candidates = [
    ...(process.env.PATH ?? "").split(delimiter).filter(Boolean).map((d) => join(d, "muse")),
    join(homedir(), ".local", "bin", "muse"),
  ];
  for (const c of candidates) {
    try { await access(c); return c; } catch { /* next */ }
  }
  throw new MuseNotFoundError();
}
