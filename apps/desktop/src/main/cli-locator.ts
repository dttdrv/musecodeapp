import { access } from "node:fs/promises";
import { execFile } from "node:child_process";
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

export async function cliVersion(): Promise<string> {
  try {
    const bin = await locateMuse();
    const out = await new Promise<string>((resolve, reject) => {
      execFile(bin, ["-V"], { timeout: 5000 }, (err, stdout) => {
        if (err) reject(err);
        else resolve(stdout);
      });
    });
    return out.trim() || "unknown";
  } catch {
    return "unknown";
  }
}
