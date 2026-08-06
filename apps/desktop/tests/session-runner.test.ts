import { describe, it, expect } from "vitest";
import { locateMuse, SessionRunner, buildExecArgs } from "../src/main/session-runner.js";
import type { AppEvent, AppSettings, StartTurnRequest } from "@muse/protocol";

describe("locateMuse", () => {
  it("finds the installed CLI", async () => {
    const p = await locateMuse();
    expect(p).toMatch(/muse$/);
  });
});

describe("buildExecArgs", () => {
  const req: StartTurnRequest = { prompt: "hi", workspace: "/tmp/ws", provider: "meta", trusted: false };

  it("maps generation settings to exec flags for non-echo providers", () => {
    const settings: AppSettings = {
      provider: "meta",
      workspace: "/tmp/ws",
      effort: "low",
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
    const args = buildExecArgs(req, {}, settings);
    expect(args).toContain("--reasoning-effort");
    expect(args).toContain("--no-parallel-tool-calls");
    expect(args).not.toContain("--parallel-tool-calls");
    expect(args).toEqual(expect.arrayContaining(["--max-model-steps", "12"]));
    expect(args).toEqual(expect.arrayContaining(["--max-tool-output-bytes", String(64 * 1024)]));
    expect(args).toContain("--disable-sandbox");
    expect(args).toEqual(expect.arrayContaining(["--sandbox-network", "restricted"]));
    expect(args).toContain("--disable-write");
    expect(args).toContain("--disable-shell");
    expect(args).toContain("--disable-web-tools");
    expect(args).toEqual(expect.arrayContaining(["--worktree", "create"]));
    expect(args).toEqual(expect.arrayContaining(["--worktree-base", "main"]));
    expect(args.at(-1)).toBe("hi");
  });

  it("maps parallelToolCalls === true to --parallel-tool-calls", () => {
    const args = buildExecArgs(req, {}, { provider: "meta", workspace: "/tmp/ws", parallelToolCalls: true });
    expect(args).toContain("--parallel-tool-calls");
    expect(args).not.toContain("--no-parallel-tool-calls");
  });

  it("--worktree existing requires and passes --worktree-existing", () => {
    const withPath = buildExecArgs(req, {}, {
      provider: "meta", workspace: "/tmp/ws",
      worktreeMode: "existing", worktreeExisting: "/tmp/wt",
    });
    expect(withPath).toEqual(expect.arrayContaining(["--worktree", "existing", "--worktree-existing", "/tmp/wt"]));
    // Without a path the CLI rejects the flag pair — skip both.
    const withoutPath = buildExecArgs(req, {}, {
      provider: "meta", workspace: "/tmp/ws",
      worktreeMode: "existing", worktreeExisting: "  ",
    });
    expect(withoutPath).not.toContain("--worktree");
    expect(withoutPath).not.toContain("--worktree-existing");
  });

  it("maps legacyShellTool to --enable-shell-tool", () => {
    const args = buildExecArgs(req, {}, { provider: "meta", workspace: "/tmp/ws", legacyShellTool: true });
    expect(args).toContain("--enable-shell-tool");
  });

  it("maps images to repeated --image flags", () => {
    const args = buildExecArgs({ ...req, images: ["/tmp/a.png", "/tmp/b.png"] }, {}, undefined);
    expect(args).toEqual(expect.arrayContaining(["--image", "/tmp/a.png", "--image", "/tmp/b.png"]));
  });

  it("skips zero/empty/default values", () => {
    const args = buildExecArgs(req, {}, {
      provider: "meta",
      workspace: "/tmp/ws",
      maxModelSteps: 0,
      maxToolOutputKb: 0,
      sandboxNetwork: "proxy-only",
      worktreeMode: "off",
      worktreeBase: "  ",
    });
    for (const f of ["--max-model-steps", "--max-tool-output-bytes", "--sandbox-network", "--worktree", "--worktree-base"]) {
      expect(args).not.toContain(f);
    }
  });

  it("gates all generation flags behind non-echo providers", () => {
    const args = buildExecArgs({ ...req, provider: "echo" }, {}, {
      provider: "echo",
      workspace: "/tmp/ws",
      effort: "low",
      model: "muse-spark-1.2",
      parallelToolCalls: true,
      maxModelSteps: 12,
      maxToolOutputKb: 64,
      disableSandbox: true,
      sandboxNetwork: "restricted",
      disableWrite: true,
      disableShell: true,
      disableWebTools: true,
      worktreeMode: "create",
      worktreeBase: "main",
    });
    expect(args).toEqual(["exec", "--json", "--workspace", "/tmp/ws", "--provider", "echo", "hi"]);
  });
});

describe("SessionRunner (echo provider, real CLI)", () => {
  it("streams deltas then a terminal event", async () => {
    const events: AppEvent[] = [];
    let exitCode: number | null = null;
    const runner = new SessionRunner({
      onEvent: (e) => events.push(e),
      onExit: (code) => { exitCode = code; },
    });
    await runner.startTurn({
      prompt: "hello runner",
      workspace: process.cwd(),
      provider: "echo",
      trusted: false,
    }, { ...process.env });
    expect(events.some((e) => e.type === "text_delta" && e.text.includes("echo:"))).toBe(true);
    const thinking = events.filter((e) => e.type === "thinking");
    expect(thinking[0]).toEqual({ type: "thinking", active: true });
    expect(thinking.at(-1)).toMatchObject({ type: "thinking", active: false });
    expect(events.filter((e) => e.type === "task")).toHaveLength(0); // echo run has only reminder/model tasks
    const terms = events.filter((e) => e.type === "terminal");
    expect(terms.at(-1)).toMatchObject({ type: "terminal", status: "completed" });
    expect(exitCode).toBe(0);
  }, 30_000);
});
