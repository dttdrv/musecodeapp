import { describe, it, expect } from "vitest";
import { locateMuse } from "../src/main/cli-locator.js";
import { buildExecArgs } from "../src/main/session-runner.js";
import type { AppSettings, StartTurnRequest } from "@muse/protocol";

describe("locateMuse", () => {
  it("finds the installed CLI", async () => {
    const p = await locateMuse();
    expect(p).toMatch(/muse$/);
  });
});

describe("buildExecArgs", () => {
  const req: StartTurnRequest = { prompt: "hi", workspace: "/tmp/ws", trusted: false };

  it("maps generation settings to exec flags", () => {
    const settings: AppSettings = {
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
    const args = buildExecArgs(req, settings);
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
    const args = buildExecArgs(req, { workspace: "/tmp/ws", parallelToolCalls: true });
    expect(args).toContain("--parallel-tool-calls");
    expect(args).not.toContain("--no-parallel-tool-calls");
  });

  it("--worktree existing requires and passes --worktree-existing", () => {
    const withPath = buildExecArgs(req, {
      workspace: "/tmp/ws",
      worktreeMode: "existing", worktreeExisting: "/tmp/wt",
    });
    expect(withPath).toEqual(expect.arrayContaining(["--worktree", "existing", "--worktree-existing", "/tmp/wt"]));
    // Without a path the CLI rejects the flag pair — skip both.
    const withoutPath = buildExecArgs(req, {
      workspace: "/tmp/ws",
      worktreeMode: "existing", worktreeExisting: "  ",
    });
    expect(withoutPath).not.toContain("--worktree");
    expect(withoutPath).not.toContain("--worktree-existing");
  });

  it("maps legacyShellTool to --enable-shell-tool", () => {
    const args = buildExecArgs(req, { workspace: "/tmp/ws", legacyShellTool: true });
    expect(args).toContain("--enable-shell-tool");
  });

  it("maps images to repeated --image flags", () => {
    const args = buildExecArgs({ ...req, images: ["/tmp/a.png", "/tmp/b.png"] }, undefined);
    expect(args).toEqual(expect.arrayContaining(["--image", "/tmp/a.png", "--image", "/tmp/b.png"]));
  });

  it("skips zero/empty/default values", () => {
    const args = buildExecArgs(req, {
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
});
