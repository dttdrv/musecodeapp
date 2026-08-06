import { spawn, type ChildProcess } from "node:child_process";
import { createInterface } from "node:readline";
import { parseEnvelopeLine, createAppEventMapper, type AppEvent, type AppSettings, type StartTurnRequest } from "@muse/protocol";
import { locateMuse } from "./cli-locator.js";

export { locateMuse } from "./cli-locator.js";

const STDERR_TAIL_LINES = 20;

export function buildExecArgs(req: StartTurnRequest, env: NodeJS.ProcessEnv, settings?: AppSettings): string[] {
  const args = ["exec", "--json", "--workspace", req.workspace];
  if (req.provider === "echo") args.push("--provider", "echo");
  if (req.provider === "openrouter") {
    args.push("--provider", "meta", "--base-url", env.MUSE_ADAPTER_URL!);
  }
  // Everything below is rejected with --provider echo (Meta-only flags).
  const meta = req.provider !== "echo";
  const model = req.model ?? settings?.model;
  if (model && meta) args.push("--model", model);
  if (settings?.effort && meta) args.push("--reasoning-effort", settings.effort);
  if (meta && settings?.parallelToolCalls === true) args.push("--parallel-tool-calls");
  if (meta && settings?.parallelToolCalls === false) args.push("--no-parallel-tool-calls");
  if (meta && settings?.maxModelSteps && settings.maxModelSteps > 0) args.push("--max-model-steps", String(settings.maxModelSteps));
  if (meta && settings?.maxToolOutputKb && settings.maxToolOutputKb > 0) args.push("--max-tool-output-bytes", String(settings.maxToolOutputKb * 1024));
  if (meta && settings?.disableSandbox) args.push("--disable-sandbox");
  if (meta && settings?.sandboxNetwork && settings.sandboxNetwork !== "proxy-only") args.push("--sandbox-network", settings.sandboxNetwork);
  if (meta && settings?.disableWrite) args.push("--disable-write");
  if (meta && settings?.disableShell) args.push("--disable-shell");
  if (meta && settings?.disableWebTools) args.push("--disable-web-tools");
  if (meta && settings?.worktreeMode === "create") args.push("--worktree", "create");
  // "--worktree existing" is rejected without --worktree-existing <PATH>; skip both when unset.
  if (meta && settings?.worktreeMode === "existing" && settings.worktreeExisting?.trim()) {
    args.push("--worktree", "existing", "--worktree-existing", settings.worktreeExisting.trim());
  }
  if (meta && settings?.worktreeBase?.trim()) args.push("--worktree-base", settings.worktreeBase.trim());
  if (meta && settings?.legacyShellTool) args.push("--enable-shell-tool");
  if (req.sessionId) args.push("--session-id", req.sessionId);
  for (const img of req.images ?? []) args.push("--image", img);
  // muse exec has no --approval-mode (TUI-only); headless mapping:
  // yolo → --yolo, "never" → --disable-approval, on-request/untrusted → CLI default.
  if (req.trusted) args.push("--trust-workspace", "--disable-approval");
  else if (settings?.yolo) args.push("--yolo");
  else if (settings?.approvalMode === "never") args.push("--disable-approval");
  args.push(req.prompt);
  return args;
}

export class SessionRunner {
  private child: ChildProcess | null = null;
  constructor(
    private hooks: {
      onEvent: (e: AppEvent) => void;
      onExit: (code: number | null, stderrTail: string) => void;
    },
  ) {}

  get running(): boolean { return this.child !== null; }

  async startTurn(req: StartTurnRequest, env: NodeJS.ProcessEnv, settings?: AppSettings): Promise<void> {
    if (this.child) throw new Error("turn already running");
    const bin = await locateMuse();
    const args = buildExecArgs(req, env, settings);

    const childEnv = { ...env };
    delete childEnv.MUSE_NO_AUTO_UPDATE; // never fight the launcher's self-update

    const stderrLines: string[] = [];
    await new Promise<void>((resolve, reject) => {
      const mapper = createAppEventMapper();
      this.child = spawn(bin, args, { env: childEnv, stdio: ["ignore", "pipe", "pipe"] });
      const rl = createInterface({ input: this.child.stdout! });
      rl.on("line", (line) => {
        const env = parseEnvelopeLine(line);
        if (!env) return;
        const ev = mapper.map(env);
        if (ev) this.hooks.onEvent(ev);
      });
      this.child.stderr!.on("data", (d) => {
        for (const l of String(d).split("\n")) {
          if (!l) continue;
          stderrLines.push(l);
          if (stderrLines.length > STDERR_TAIL_LINES) stderrLines.shift();
        }
      });
      this.child.on("error", reject);
      this.child.on("exit", (code) => {
        this.child = null;
        this.hooks.onExit(code, stderrLines.join("\n"));
        resolve();
      });
    });
  }

  cancel(): void { this.child?.kill("SIGINT"); }
}
