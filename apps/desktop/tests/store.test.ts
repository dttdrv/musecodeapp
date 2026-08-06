import { describe, it, expect, beforeEach } from "vitest";
import { createAppStore } from "../src/renderer/src/store.js";
import type { MuseBridge } from "../src/renderer/src/api.js";

function fakeBridge(): MuseBridge {
  return {
    startTurn: async () => ({ sessionId: "test-session" }),
    cancelTurn: async () => {},
    onEvent: () => () => {},
    onExit: () => () => {},
    listSessions: async () => [],
    openSession: async () => ({ sessionId: "", turns: [] }),
    deleteSession: async () => ({ ok: true }),
    exportSession: async () => ({}),
    getSettings: async () => ({ provider: "echo", workspace: "/tmp", onboarded: true }),
    setSettings: async () => {},
    paymentGate: async () => ({ require_payment: false }),
    openExternal: async () => {},
    mcpList: async () => [],
    mcpSave: async () => {},
    skillsList: async () => [],
    setSkillEnabled: async () => ({ ok: true }),
    listProjects: async () => [],
    addProject: async () => [],
    removeProject: async () => [],
    pickFolder: async () => null,
    pickFiles: async () => [],
    gitStatus: async () => ({ branch: null, changed: [], worktrees: [] }),
    authStatus: async () => ({ loggedIn: false }),
    authLogin: async () => ({ ok: true, output: "" }),
    authLoginCancel: async () => {},
    authSetKey: async () => ({ loggedIn: true }),
    authLogout: async () => ({ ok: true }),
    listModels: async () => [],
    channelStatus: async () => { throw new Error("offline"); },
    cliVersion: async () => "unknown",
    checkCliUpdate: async () => { throw new Error("offline"); },
    appUpdateCheck: async () => ({ status: "dev-mode" }),
    voiceStart: async () => {},
    voiceStop: async () => {},
    onVoiceTranscript: () => () => {},
  };
}

let store: ReturnType<typeof createAppStore>;

describe("app store", () => {
  beforeEach(async () => {
    store = createAppStore(fakeBridge());
    await store.getState().loadSettings();
  });

  it("appends deltas to the running turn and completes", async () => {
    await store.getState().send("hi");
    store.getState()._apply({ type: "text_delta", text: "echo: hi" });
    store.getState()._apply({ type: "terminal", status: "completed" });
    const t = store.getState().turns[0];
    expect(t.text).toBe("echo: hi");
    expect(t.status).toBe("completed");
    expect(store.getState().streaming).toBe(false);
  });

  it("marks the turn failed on terminal failed", async () => {
    await store.getState().send("boom");
    store.getState()._apply({ type: "terminal", status: "failed", reason: "provider error" });
    expect(store.getState().turns[0].status).toBe("failed");
  });

  it("collects task events on the current turn", async () => {
    await store.getState().send("work");
    store.getState()._apply({ type: "task", taskId: "t1", phase: "started", taskKind: "model.unknown.response" });
    store.getState()._apply({ type: "task", taskId: "t1", phase: "completed" });
    const tasks = store.getState().turns[0].tasks;
    expect(tasks).toHaveLength(1);
    expect(tasks[0].phase).toBe("completed");
  });

  it("surfaces bridge errors as failed turns", async () => {
    const b = fakeBridge();
    b.startTurn = async () => { throw new Error("OpenRouter API key not set"); };
    store = createAppStore(b);
    await store.getState().loadSettings();
    await store.getState().send("hi");
    const t = store.getState().turns[0];
    expect(t.status).toBe("failed");
    expect(t.stderrTail).toContain("OpenRouter");
  });
});
