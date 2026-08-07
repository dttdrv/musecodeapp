// Renders the app icon: an original "spark" mark on a macOS squircle.
// Writes apps/desktop/build/icon.png (dark tile) and icon-light.png (light tile);
// the app switches its dock icon between them to match the effective theme.
// Usage: node scripts/make-icon.cjs
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

app.setPath("userData", "/tmp/muse-icon-profile");

const SIZE = 1024;

const spark = `<defs>
    <linearGradient id="spark" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#4da3ff"/>
      <stop offset="0.5" stop-color="#7b6bff"/>
      <stop offset="1" stop-color="#c15bff"/>
    </linearGradient>
  </defs>
  <path d="M512 250
    C 536 400 624 488 774 512
    C 624 536 536 624 512 774
    C 488 624 400 536 250 512
    C 400 488 488 400 512 250 Z" fill="url(#spark)"/>`;

// macOS icon grid: 824x824 rounded square centered on the 1024 canvas.
function tile(bg, sheenOpacity) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      ${bg}
    </linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="${sheenOpacity}"/>
      <stop offset="0.4" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect x="100" y="100" width="824" height="824" rx="195" fill="url(#bg)"/>
  <rect x="100" y="100" width="824" height="824" rx="195" fill="url(#sheen)"/>
  ${spark}
</svg>`;
}

const DARK = tile(`
      <stop offset="0" stop-color="#26272e"/>
      <stop offset="0.55" stop-color="#141519"/>
      <stop offset="1" stop-color="#0b0b0e"/>`, "0.10");

const LIGHT = tile(`
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="0.55" stop-color="#f2f4f6"/>
      <stop offset="1" stop-color="#e2e6ea"/>`, "0.35");

async function render(svg) {
  const w = new BrowserWindow({
    width: SIZE,
    height: SIZE,
    show: false,
    transparent: true,
    backgroundColor: "#00000000",
    webPreferences: { offscreen: true },
  });
  const html = `<!doctype html><html><body style="margin:0;background:transparent">${svg}</body></html>`;
  await w.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  await new Promise((r) => setTimeout(r, 1000));
  const img = await w.webContents.capturePage();
  w.close();
  return img.toPNG();
}

app.whenReady().then(async () => {
  const outDir = path.join(__dirname, "../apps/desktop/build");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "icon.png"), await render(DARK));
  fs.writeFileSync(path.join(outDir, "icon-light.png"), await render(LIGHT));
  app.quit();
});
