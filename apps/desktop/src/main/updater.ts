import { app } from "electron";
import { autoUpdater } from "electron-updater";

export async function checkAppUpdate(): Promise<{ status: string }> {
  if (!app.isPackaged) return { status: "dev-mode" };
  try {
    const r = await autoUpdater.checkForUpdates();
    if (r?.updateInfo && r.updateInfo.version !== app.getVersion()) {
      // Downloads in the background and installs on the next app quit
      // (electron-updater's autoInstallOnAppQuit default).
      void autoUpdater.downloadUpdate();
      return { status: `downloading ${r.updateInfo.version}` };
    }
    return { status: "up-to-date" };
  } catch (e: any) {
    return { status: `error: ${e?.message ?? e}` };
  }
}
