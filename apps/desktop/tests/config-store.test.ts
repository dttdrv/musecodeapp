import { describe, it, expect } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { makeSettingsStore } from "../src/main/config-store.js";
import type { AppSettings } from "@muse/protocol";

function tempStore() {
  const dir = mkdtempSync(join(tmpdir(), "muse-settings-"));
  return { dir, store: makeSettingsStore(dir) };
}

describe("settings store", () => {
  it("applies defaults when no file exists", () => {
    const { dir, store } = tempStore();
    try {
      expect(store.load()).toEqual({
        provider: "echo",
        workspace: process.cwd(),
        effort: "high",
        approvalMode: "on-request",
        yolo: false,
        projects: [],
      });
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("round-trips generation settings fields", () => {
    const { dir, store } = tempStore();
    try {
      const s: AppSettings = {
        provider: "meta",
        workspace: "/tmp/ws",
        effort: "low",
        approvalMode: "never",
        yolo: true,
        projects: ["/tmp/ws"],
        parallelToolCalls: false,
        maxModelSteps: 12,
        maxToolOutputKb: 64,
        disableSandbox: true,
        sandboxNetwork: "restricted",
        disableWrite: true,
        disableShell: true,
        disableWebTools: true,
        worktreeMode: "create",
        worktreeBase: "main",
      };
      store.save(s);
      expect(store.load()).toEqual(s);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("leaves unset generation fields undefined", () => {
    const { dir, store } = tempStore();
    try {
      store.save({ provider: "echo", workspace: "/tmp/ws" });
      const loaded = store.load();
      expect(loaded.parallelToolCalls).toBeUndefined();
      expect(loaded.maxModelSteps).toBeUndefined();
      expect(loaded.sandboxNetwork).toBeUndefined();
      expect(loaded.worktreeMode).toBeUndefined();
      expect(loaded.worktreeBase).toBeUndefined();
      expect(loaded.effort).toBe("high");
      expect(loaded.approvalMode).toBe("on-request");
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
