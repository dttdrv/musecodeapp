// Copies the installed Muse Code CLI (launcher + latest downloaded binary)
// into apps/desktop/build/cli/ so electron-builder ships it inside the app.
// The app prefers a system-installed CLI at runtime; this bundle is the
// out-of-the-box fallback for machines without one.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const binDir = path.join(os.homedir(), ".local", "bin");
const out = path.join(__dirname, "..", "apps", "desktop", "build", "cli");

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const launcher = path.join(binDir, "muse");
if (!fs.existsSync(launcher)) {
  console.warn("bundle-cli: no muse CLI at ~/.local/bin/muse; packaging without the bundled CLI");
  process.exit(0);
}

const bins = fs.readdirSync(binDir).filter((f) => f.startsWith("muse-bin-")).sort();
const files = ["muse", ...(bins.length ? [bins[bins.length - 1]] : [])];
for (const f of files) {
  fs.copyFileSync(path.join(binDir, f), path.join(out, f));
  fs.chmodSync(path.join(out, f), 0o755);
}
console.log(`bundle-cli: packed ${files.join(", ")}`);
