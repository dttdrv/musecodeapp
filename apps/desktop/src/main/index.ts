import { app, BrowserWindow } from "electron";
import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { registerIpc } from "./ipc.js";

// MUSE_DRIVER=1: scripted click-through that screenshots every view (dev verification).
// MUSE_DRIVER=profile: isolated userData + no single-instance lock, no scripted flow (for CDP-driven tests).
const DRIVER = !!process.env.MUSE_DRIVER;
const DRIVE = process.env.MUSE_DRIVER === "1";
if (DRIVER) app.setPath("userData", "/tmp/muse-driver-profile");

const gotLock = DRIVER ? true : app.requestSingleInstanceLock();
if (!gotLock) app.quit();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function drive(win: BrowserWindow): Promise<void> {
  const shot = async (name: string) => {
    const img = await win.webContents.capturePage();
    writeFileSync(`/tmp/muse-driver-${name}.png`, img.toPNG());
    console.log(`[driver] captured ${name}`);
  };
  const clickByText = (text: string) =>
    win.webContents.executeJavaScript(
      `[...document.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)}))?.click(); "ok"`);
  const log = (m: string) => { console.log(`[driver] ${m}`); };

  await sleep(3500);
  await shot("01-home");
  await clickByText("Skills"); await sleep(1200); await shot("02-skills");
  await win.webContents.executeJavaScript(`document.querySelector('[title="Settings"]')?.click(); "ok"`);
  await sleep(1200); await shot("04-settings");
  await clickByText("Generation"); await sleep(800); await shot("03-settings-generation");
  await clickByText("Back to app"); await sleep(600);
  await clickByText("New chat"); await sleep(1000);
  // Send an echo turn end-to-end.
  await win.webContents.executeJavaScript(`
    const ta = document.querySelector("textarea");
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value").set;
    setter.call(ta, "driver smoke turn");
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    ta.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    "ok"`);
  await sleep(4000); await shot("05-echo-turn");
  // Open the first history session, if any.
  const opened = await win.webContents.executeJavaScript(
    `[...document.querySelectorAll("button")].filter((b) => b.className.includes("pl-7") || b.className.includes("text-left h-8"))[0]?.click() ?? "none"`);
  log(`session open click: ${JSON.stringify(opened)}`);
  await sleep(1500); await shot("06-opened-session");
  log("done");
  app.quit();
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 560,
    show: !DRIVE,
    titleBarStyle: "hiddenInset",
    trafficLightPosition: { x: 16, y: 16 },
    backgroundColor: "#1F1F22",
    webPreferences: {
      preload: join(__dirname, "../preload/preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL);
  else void win.loadFile(join(__dirname, "../renderer/index.html"));
  if (DRIVE) win.webContents.once("did-finish-load", () => void drive(win));
}

void app.whenReady().then(() => {
  registerIpc();
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
