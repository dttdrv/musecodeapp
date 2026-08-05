import { describe, it, expect } from "vitest";
import { locateMuse, SessionRunner } from "../src/main/session-runner.js";
import type { AppEvent } from "@muse/protocol";

describe("locateMuse", () => {
  it("finds the installed CLI", async () => {
    const p = await locateMuse();
    expect(p).toMatch(/muse$/);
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
    const terms = events.filter((e) => e.type === "terminal");
    expect(terms.at(-1)).toMatchObject({ type: "terminal", status: "completed" });
    expect(exitCode).toBe(0);
  }, 30_000);
});
