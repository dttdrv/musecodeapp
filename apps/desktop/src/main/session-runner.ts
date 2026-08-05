import { spawn, type ChildProcess } from "node:child_process";
import { createInterface } from "node:readline";
import { parseEnvelopeLine, toAppEvent, type AppEvent, type AppSettings, type StartTurnRequest } from "@muse/protocol";
import { locateMuse } from "./cli-locator.js";

export { locateMuse } from "./cli-locator.js";

const STDERR_TAIL_LINES = 20;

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
    const args = ["exec", "--json", "--workspace", req.workspace];
    if (req.provider === "echo") args.push("--provider", "echo");
    if (req.provider === "openrouter") {
      args.push("--provider", "meta", "--base-url", env.MUSE_ADAPTER_URL!);
    }
    // --model/--reasoning-effort are rejected with --provider echo (Meta-only flags).
    const model = req.model ?? settings?.model;
    if (model && req.provider !== "echo") args.push("--model", model);
    if (settings?.effort && req.provider !== "echo") args.push("--reasoning-effort", settings.effort);
    if (req.sessionId) args.push("--session-id", req.sessionId);
    // muse exec has no --approval-mode (TUI-only); headless mapping:
    // yolo → --yolo, "never" → --disable-approval, on-request/untrusted → CLI default.
    if (req.trusted) args.push("--trust-workspace", "--disable-approval");
    else if (settings?.yolo) args.push("--yolo");
    else if (settings?.approvalMode === "never") args.push("--disable-approval");
    args.push(req.prompt);

    const childEnv = { ...env };
    delete childEnv.MUSE_NO_AUTO_UPDATE; // never fight the launcher's self-update

    const stderrLines: string[] = [];
    await new Promise<void>((resolve, reject) => {
      this.child = spawn(bin, args, { env: childEnv, stdio: ["ignore", "pipe", "pipe"] });
      const rl = createInterface({ input: this.child.stdout! });
      rl.on("line", (line) => {
        const env = parseEnvelopeLine(line);
        if (!env) return;
        const ev = toAppEvent(env);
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
