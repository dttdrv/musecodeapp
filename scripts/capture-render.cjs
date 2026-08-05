// One-off render capture of the running dev server.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs");

// Separate profile so we don't collide with the dev app's SingletonLock.
app.setPath("userData", "/tmp/muse-capture-profile");
app.whenReady().then(async () => {
  const w = new BrowserWindow({
    width: 1280, height: 840, show: false,
    webPreferences: {
      preload: require("node:path").join(__dirname, "../apps/desktop/out/preload/preload.js"),
      contextIsolation: true,
      sandbox: false,
    },
  });
  w.webContents.on("console-message", (_e, _l, msg) => console.error("[renderer]", msg.slice(0, 300)));
  await w.loadURL(process.argv[2] ?? "http://localhost:5173");
  await new Promise((r) => setTimeout(r, 4000));
  const img = await w.webContents.capturePage();
  fs.writeFileSync("/tmp/muse-render.png", img.toPNG());
  app.quit();
});
