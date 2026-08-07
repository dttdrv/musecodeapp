import { app } from "electron";
import { access, mkdir, readdir, copyFile, chmod } from "node:fs/promises";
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
  const seeded = await seedBundledCli();
  if (seeded) return seeded;
  throw new MuseNotFoundError();
}

// Packaged builds ship a CLI snapshot in Resources/cli. Seed it into the
// writable userData dir on first use so the launcher's self-update keeps
// working there (the .app bundle itself is read-only).
async function seedBundledCli(): Promise<string | null> {
  if (!app?.isPackaged) return null;
  const srcDir = join(process.resourcesPath, "cli");
  try { await access(join(srcDir, "muse")); } catch { return null; }
  const destDir = join(app.getPath("userData"), "cli");
  const dest = join(destDir, "muse");
  try { await access(dest); return dest; } catch { /* seed below */ }
  await mkdir(destDir, { recursive: true });
  for (const f of await readdir(srcDir)) {
    await copyFile(join(srcDir, f), join(destDir, f));
    await chmod(join(destDir, f), 0o755);
  }
  return dest;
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
