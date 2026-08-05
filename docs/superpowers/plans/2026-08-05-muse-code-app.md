# Muse Code App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the macOS Muse Code App — an Electron + React desktop app that drives the locally installed Muse Code CLI (`muse exec --json`), in Meta's AI design language, with Meta-native billing surface, an OpenRouter test backend, voice input, MCP config UI, and auto-update.

**Architecture:** Electron main process spawns `muse exec` per turn and parses its JSONL event stream; a local HTTP adapter translates the OpenAI Responses API to OpenRouter chat/completions for the test backend; the renderer is React 19 + Tailwind 4 with a Meta token theme. Session history and settings belong to the CLI — the app reads them, never duplicates them.

**Tech Stack:** Node ≥ 22, npm workspaces, TypeScript 5, Electron + electron-vite + electron-builder + electron-updater, React 19, Tailwind CSS 4 (@tailwindcss/vite), zustand 5, vitest 3, ws, lucide-react, @fontsource/montserrat.

**Spec:** `docs/superpowers/specs/2026-08-05-muse-code-app-design.md` — read it first. Section numbers below reference it.

## Global Constraints

- macOS only; Apple Silicon + Intel builds. Every task must work on `Darwin`.
- The CLI is the source of truth: never hardcode model lists, prices, or versions (spec §7).
- Never set `MUSE_NO_AUTO_UPDATE`; never fight the launcher's self-update (spec §3.1).
- API keys go via environment (`META_API_KEY`) or stdin — never CLI arguments, never shell history (spec §4.2). OpenRouter key stored via Electron `safeStorage`.
- `~/.config/muse/settings.json` writes must preserve `schema_version: 1`, be atomic, and respect `.settings.json.lock` (spec §6).
- The CLI speaks the OpenAI **Responses API only** — all inference translation targets that protocol (spec §12).
- CLI location: first `muse` on `PATH`, fallback `~/.local/bin/muse` (spec §3.1).
- Design tokens, motion, and typography come from the Meta token set in spec §8 — no ad-hoc colors/radii/durations in components.
- TDD: failing test first, minimal implementation, commit per task. Commits use Conventional Commits (`feat:`, `fix:`, `test:`, `chore:`).
- Package manager: npm (workspaces). Test runner: vitest. Do not add other frameworks.

## File Structure

```
apps/desktop/
  package.json                      # electron app manifest
  electron.vite.config.ts           # main/preload/renderer build config
  electron-builder.yml              # mac packaging (arm64+x64, GitHub publish)
  src/main/index.ts                 # app entry, BrowserWindow, single-instance
  src/main/preload.ts               # contextBridge API surface
  src/main/cli-locator.ts           # find the muse binary
  src/main/session-runner.ts        # spawn muse exec, parse JSONL, emit normalized events
  src/main/config-store.ts          # read auth.json (state only), session index SQLite
  src/main/settings-writer.ts       # MCP server config writes (lock-aware, atomic)
  src/main/channel-service.ts       # poll muse-stable channel, trigger CLI update check
  src/main/updater.ts               # electron-updater wiring
  src/main/ipc.ts                   # all ipcMain handlers
  src/main/openrouter/server.ts     # local HTTP adapter server
  src/main/openrouter/translate-request.ts  # Responses API req -> OpenRouter chat req
  src/main/openrouter/translate-stream.ts   # OpenRouter SSE -> Responses API SSE
  src/main/openrouter/catalog.ts    # GET /muse-code/models
  src/main/voice/asr-client.ts      # shortwave duplex ASR websocket client
  src/main/voice/macos-speech.swift # SFSpeechRecognizer helper (fallback)
  src/main/voice/macos-speech.ts    # spawn/bridge for the Swift helper
  src/renderer/index.html
  src/renderer/src/main.tsx
  src/renderer/src/App.tsx
  src/renderer/src/theme/tokens.css # Meta design tokens (light/dark) + Tailwind @theme
  src/renderer/src/theme/fonts.css  # Optimistic (dev hotlink) + Montserrat
  src/renderer/src/theme/motion.css # Meta curves/durations utilities
  src/renderer/src/store.ts         # zustand app store
  src/renderer/src/api.ts           # typed window.muse bridge client
  src/renderer/src/components/Sidebar.tsx
  src/renderer/src/components/ChatView.tsx
  src/renderer/src/components/MessageList.tsx
  src/renderer/src/components/TaskCard.tsx
  src/renderer/src/components/Composer.tsx
  src/renderer/src/components/ThinkingRing.tsx   # conic Meta gradient loop
  src/renderer/src/components/EmptyState.tsx     # greeting + suggestion chips
  src/renderer/src/components/ModelPicker.tsx
  src/renderer/src/components/TierBadge.tsx
  src/renderer/src/components/PaymentBanner.tsx
  src/renderer/src/components/UpdateNag.tsx
  src/renderer/src/components/SettingsDialog.tsx # provider, keys, MCP editor, about
  src/renderer/src/components/ui/Button.tsx      # Meta pill buttons (3 sizes, 4 variants)
  src/renderer/src/components/ui/Badge.tsx
  src/renderer/src/components/ui/Card.tsx
  src/renderer/src/components/ui/Dialog.tsx
  src/renderer/src/components/ui/Popover.tsx
  src/renderer/src/components/ui/Switch.tsx
  src/renderer/src/components/ui/Tooltip.tsx
packages/protocol/
  package.json
  src/envelope.ts                   # CLI JSONL envelope types + parser
  src/payloads.ts                   # payload_type unions (run/task/turn events)
  src/normalize.ts                  # envelope -> renderer-facing AppEvent
  src/ipc.ts                        # IPC channel names + request/response types
  src/index.ts
  tests/envelope.test.ts
  tests/normalize.test.ts
  tests/fixtures/echo-turn.jsonl    # recorded from real CLI (Task 1)
  tests/fixtures/echo-multiturn.jsonl
scripts/
  spike-cli.sh                      # Task 1: record fixtures + probe CLI behavior
  spike-adapter.mjs                 # Task 2: request-logging probe server
docs/spikes/
  01-cli-behavior.md                # Task 1 findings
  02-openrouter-adapter.md          # Task 2 findings
```

## Execution Order & Risk

Tasks 1–2 are spikes that validate the spec's open risks §13.1–§13.4 against the
real CLI. Later tasks assume their findings; if a spike's finding contradicts this
plan, update the plan before continuing.

---

### Task 1: Repo scaffold + CLI behavior spike

**Files:**
- Create: `package.json`, `tsconfig.base.json`, `packages/protocol/package.json`, `apps/desktop/package.json`
- Create: `scripts/spike-cli.sh`
- Create: `packages/protocol/tests/fixtures/echo-turn.jsonl`, `packages/protocol/tests/fixtures/echo-multiturn.jsonl` (generated)
- Create: `docs/spikes/01-cli-behavior.md`

**Interfaces:**
- Consumes: nothing (first task).
- Produces: workspace layout all later tasks build in; recorded fixtures used by Tasks 3–5; spike notes answering: (a) does `muse exec --session-id <id>` continue a session, (b) exact `muse export` output shape, (c) event ordering guarantees.

- [ ] **Step 1: Initialize the workspace**

`package.json` (root):

```json
{
  "name": "muse-code-app",
  "private": true,
  "workspaces": ["apps/*", "packages/*"],
  "scripts": {
    "test": "vitest run",
    "dev": "npm run dev -w apps/desktop",
    "build": "npm run build -w apps/desktop"
  },
  "devDependencies": {
    "typescript": "^5.6.0",
    "vitest": "^3.0.0"
  },
  "engines": { "node": ">=22" }
}
```

`tsconfig.base.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true
  }
}
```

`packages/protocol/package.json`:

```json
{
  "name": "@muse/protocol",
  "version": "0.1.0",
  "type": "module",
  "exports": { ".": "./src/index.ts" },
  "devDependencies": { "typescript": "^5.6.0" }
}
```

`apps/desktop/package.json` (dependencies installed in Task 6; create the stub now):

```json
{
  "name": "@muse/desktop",
  "version": "0.1.0",
  "private": true,
  "main": "out/main/index.js",
  "scripts": { "dev": "electron-vite dev", "build": "electron-vite build" }
}
```

Run: `npm install`
Expected: installs cleanly, creates `node_modules` at root.

- [ ] **Step 2: Write the spike script**

`scripts/spike-cli.sh`:

```bash
#!/usr/bin/env bash
# Records real CLI behavior for the app. Safe: echo provider is offline/free.
set -euo pipefail
MUSE="$(command -v muse || echo "$HOME/.local/bin/muse")"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FIX="$ROOT/packages/protocol/tests/fixtures"
mkdir -p "$FIX"

echo "== version =="
"$MUSE" --version

echo "== single echo turn =="
"$MUSE" exec --provider echo --json --workspace "$ROOT" "say hi" \
  | tee "$FIX/echo-turn.jsonl"

echo "== multi-turn: first turn, capture session id =="
SID=$("$MUSE" exec --provider echo --json --workspace "$ROOT" "remember the word platypus" \
  | tee "$FIX/echo-multiturn.jsonl" \
  | grep -m1 '"stream":{"kind":"session"' | sed -E 's/.*"kind":"session","id":"([^"]+)".*/\1/')
echo "session id: $SID"

echo "== multi-turn: second turn with --session-id =="
"$MUSE" exec --provider echo --json --workspace "$ROOT" --session-id "$SID" \
  "what word did I ask you to remember?" | tee -a "$FIX/echo-multiturn.jsonl"

echo "== export =="
"$MUSE" export --last --out /tmp/muse-export-probe.json && head -c 2000 /tmp/muse-export-probe.json

echo "== workspace flag without flag (cwd default) =="
cd /tmp && "$MUSE" exec --provider echo --json "probe" | head -2 || true
```

Run: `chmod +x scripts/spike-cli.sh && scripts/spike-cli.sh`
Expected: exits 0; fixtures written; the second turn's output shows whether
`--session-id` continued the same session (check: does the session id in the
second half of `echo-multiturn.jsonl` equal `$SID`? does the run see prior
context? Note: echo provider is stateless — the *envelope's* session id is the
signal, not the reply text).

- [ ] **Step 3: Document findings**

Write `docs/spikes/01-cli-behavior.md` answering, with evidence pasted from the
fixtures:
1. Full list of `payload_type`s observed, in order, for one turn.
2. Does `--session-id <existing>` resume the same session stream? (yes/no + proof)
3. `muse export` JSON top-level keys and how turns/tasks are represented.
4. stderr behavior (e.g. the `muse: workspace root:` line) — what the app must
   keep out of the JSONL parser path.
5. Any `record_type` values besides `event`/`status`/`reconciliation`.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: workspace scaffold + CLI behavior spike fixtures"
```

---

### Task 2: OpenRouter adapter spike

**Goal:** prove that `muse exec --base-url <local>` works end-to-end against a
translating proxy, and discover everything the CLI calls besides `POST /v1/responses`.

**Prerequisite:** user provides an OpenRouter API key. Export it:
`export OPENROUTER_API_KEY=sk-or-...`. If no key is available, do the Meta-catalog
discovery (Step 1) and the request-logging probe (Steps 2–3) anyway; mark live
inference as blocked in the notes.

**Files:**
- Create: `scripts/spike-adapter.mjs`
- Create: `docs/spikes/02-openrouter-adapter.md`

**Interfaces:**
- Consumes: Task 1's CLI knowledge.
- Produces: the **exact** `/muse-code/models` catalog JSON shape (consumed by
  `openrouter/catalog.ts` in Task 4); the exact Responses request body the CLI
  sends (consumed by `translate-request.ts`); the list of extra endpoints to stub.

- [ ] **Step 1: Capture the real catalog shape (uses existing Meta login, prints nothing secret)**

```bash
TOKEN=$(jq -r '.providers.meta.api_key // .providers.meta.access_token' ~/.config/muse/auth.json)
curl -sf https://api.meta.ai/muse-code/models \
  -H "Authorization: Bearer $TOKEN" -H "x-api-version: 1.0.0" \
  | jq 'if type=="object" then (.rows // .models // .data // .) else . end
        | if type=="array" then .[0:2] else . end' \
  > /tmp/muse-catalog-sample.json
cat /tmp/muse-catalog-sample.json
```

Record the full shape (field names of a row, how the default model is marked, the
`provider` field value) in the spike notes. If the endpoint 404s/500s, note that
and fall back to the CLI's own error strings ("model catalog row provider does not
match request provider" implies rows carry `provider`).

- [ ] **Step 2: Write the logging probe server**

`scripts/spike-adapter.mjs` — logs every request the CLI makes, answers
`/muse-code/models` with the shape from Step 1 (one model whose `id` is an
OpenRouter model id), answers `POST /v1/responses` by translating to OpenRouter
chat/completions and streaming back minimal Responses-API SSE, 404s everything
else while logging it:

```js
#!/usr/bin/env node
// Spike: what does muse exec call under --base-url, and does it accept our SSE?
import http from "node:http";

const KEY = process.env.OPENROUTER_API_KEY;
const MODEL = "cohere/north-mini-code:free";
const log = (...a) => console.error("[probe]", ...a);

const catalog = {
  default_model: MODEL,
  rows: [{ id: MODEL, provider: "meta", display_name: "North Mini Code (free)" }],
};

function sse(res, events) {
  res.writeHead(200, {
    "content-type": "text/event-stream",
    "x-api-version": "1.0.0",
    "cache-control": "no-cache",
  });
  for (const [event, data] of events) {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }
  res.write("data: [DONE]\n\n");
  res.end();
}

const server = http.createServer(async (req, res) => {
  const body = await new Promise((r) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => r(b));
  });
  log(req.method, req.url, body.slice(0, 4000));

  if (req.url === "/muse-code/models") {
    res.writeHead(200, { "content-type": "application/json", "x-api-version": "1.0.0" });
    return res.end(JSON.stringify(catalog));
  }
  if (req.method === "POST" && req.url === "/v1/responses") {
    if (!KEY) return sse(res, [["response.failed", { response: { status: "failed", error: { message: "no OPENROUTER_API_KEY" } } }]]);
    const r = JSON.parse(body);
    const text = typeof r.input === "string" ? r.input :
      r.input?.find?.((i) => i.type === "message")?.content?.find?.((c) => c.type === "input_text")?.text ?? "";
    const or = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, messages: [{ role: "user", content: text }] }),
    });
    const j = await or.json();
    const out = j.choices?.[0]?.message?.content ?? "(empty)";
    const id = "resp_" + Date.now();
    return sse(res, [
      ["response.created", { response: { id, object: "response", created_at: Date.now() / 1000, model: MODEL, status: "in_progress", output: [] } }],
      ["response.output_item.added", { output_index: 0, item: { id: "msg_1", type: "message", role: "assistant", status: "in_progress", content: [] } }],
      ["response.content_part.added", { item_id: "msg_1", output_index: 0, content_index: 0, part: { type: "output_text", text: "" } }],
      ["response.output_text.delta", { item_id: "msg_1", output_index: 0, content_index: 0, delta: out }],
      ["response.output_text.done", { item_id: "msg_1", output_index: 0, content_index: 0, text: out }],
      ["response.output_item.done", { output_index: 0, item: { id: "msg_1", type: "message", role: "assistant", status: "completed", content: [{ type: "output_text", text: out }] } }],
      ["response.completed", { response: { id, status: "completed", usage: { input_tokens: j.usage?.prompt_tokens ?? 0, output_tokens: j.usage?.completion_tokens ?? 0, total_tokens: j.usage?.total_tokens ?? 0 } } }],
    ]);
  }
  log("UNHANDLED", req.method, req.url);
  res.writeHead(404).end(JSON.stringify({ error: "probe: unhandled" }));
});
server.listen(0, "127.0.0.1", () => {
  console.log(`PROBE_PORT=${server.address().port}`);
});
```

- [ ] **Step 3: Run the real CLI against the probe**

```bash
node scripts/spike-adapter.mjs &  # note PROBE_PORT
META_API_KEY=dummy muse exec --provider meta --json \
  --base-url http://127.0.0.1:$PROBE_PORT \
  --model "cohere/north-mini-code:free" \
  --workspace "$PWD" \
  "reply with exactly: adapter ok"
```

Expected: the CLI streams a reply. Record in the notes: every request path the
probe logged (especially any beyond `/muse-code/models` and `/v1/responses`), the
exact request body of `POST /v1/responses` (tools? instructions? reasoning?
include?), whether the CLI rejected anything (model validation, headers, event
names), and what had to change to get a clean turn.

- [ ] **Step 4: Write `docs/spikes/02-openrouter-adapter.md`**

Include: catalog row schema (verbatim), full Responses request body (verbatim),
extra endpoints discovered + what 404'd safely vs broke the run, SSE event
sequence the CLI accepted, model-validation behavior.

- [ ] **Step 5: Commit**

```bash
git add scripts/spike-adapter.mjs docs/spikes/02-openrouter-adapter.md
git commit -m "chore: OpenRouter adapter spike + discovered wire shapes"
```

---

### Task 3: `@muse/protocol` — envelope parser

**Files:**
- Create: `packages/protocol/src/envelope.ts`, `packages/protocol/src/payloads.ts`, `packages/protocol/src/index.ts`
- Test: `packages/protocol/tests/envelope.test.ts`
- Consumes: `packages/protocol/tests/fixtures/echo-turn.jsonl` (Task 1)

**Interfaces:**
- Produces (used by Tasks 4, 5, 8):
  - `parseEnvelopeLine(line: string): Envelope | null` — null on blank/non-JSON lines (stderr interleavings)
  - `interface Envelope { schema_version: number; id: string; stream: { kind: string; id: string }; sequence: number; record_type: string; durability: string; payload_type: string; payload: unknown }`
  - `type Payload = RunOutputDelta | RunTerminal | TaskLifecycle | TurnInputUser | RunStarted | CommandAccepted | SessionRunLinked | UnknownPayload` with `kind` discriminants `"run_output_delta" | "run_terminal" | "task_lifecycle" | "turn_input_user" | "run_started" | "command_accepted" | "session_run_linked" | "unknown"`
  - `payloadKind(env: Envelope): Payload`

- [ ] **Step 1: Write the failing test**

`packages/protocol/tests/envelope.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseEnvelopeLine, payloadKind } from "../src/index.js";

const lines = readFileSync(new URL("./fixtures/echo-turn.jsonl", import.meta.url), "utf8")
  .split("\n").filter(Boolean);

describe("parseEnvelopeLine", () => {
  it("parses every fixture line", () => {
    for (const line of lines) {
      const env = parseEnvelopeLine(line);
      expect(env, line.slice(0, 120)).not.toBeNull();
      expect(env!.schema_version).toBe(1);
      expect(env!.payload_type).toBeTypeOf("string");
    }
  });
  it("returns null for non-JSON lines", () => {
    expect(parseEnvelopeLine("muse: workspace root: /tmp (cwd default)")).toBeNull();
    expect(parseEnvelopeLine("")).toBeNull();
  });
});

describe("payloadKind", () => {
  it("finds the assistant text stream and terminal event", () => {
    const kinds = lines.map((l) => payloadKind(parseEnvelopeLine(l)!).kind);
    expect(kinds).toContain("run_output_delta");
    expect(kinds).toContain("run_terminal");
    expect(kinds[0]).toBe("command_accepted");
  });
  it("maps unknown payload_types to unknown without throwing", () => {
    const env = parseEnvelopeLine(JSON.stringify({
      schema_version: 1, id: "x", stream: { kind: "session", id: "s" },
      sequence: 1, record_type: "event", durability: "durable",
      payload_type: "future.thing.v9", payload: { kind: "brand_new" },
    }))!;
    expect(payloadKind(env).kind).toBe("unknown");
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run packages/protocol/tests/envelope.test.ts`
Expected: FAIL — module `../src/index.js` does not exist.

- [ ] **Step 3: Implement**

`packages/protocol/src/envelope.ts`:

```ts
export interface Envelope {
  schema_version: number;
  id: string;
  stream: { kind: string; id: string };
  sequence: number;
  record_type: string;
  durability: string;
  causation_id?: string;
  payload_type: string;
  payload_schema_version?: number;
  payload: unknown;
}

export function parseEnvelopeLine(line: string): Envelope | null {
  const t = line.trim();
  if (!t || !t.startsWith("{")) return null;
  try {
    const j = JSON.parse(t);
    if (typeof j?.payload_type !== "string" || typeof j?.schema_version !== "number") return null;
    return j as Envelope;
  } catch {
    return null;
  }
}
```

`packages/protocol/src/payloads.ts`:

```ts
import type { Envelope } from "./envelope.js";

export type Payload =
  | { kind: "command_accepted"; commandId: string }
  | { kind: "session_run_linked"; runId: string }
  | { kind: "turn_input_user"; prompt: string }
  | { kind: "run_started"; prompt: string }
  | { kind: "task_lifecycle"; phase: string; taskKind?: string; summary?: string }
  | { kind: "run_output_delta"; text: string }
  | { kind: "run_terminal"; terminal: string; text?: string; reason?: string | null }
  | { kind: "unknown" };

export function payloadKind(env: Envelope): Payload {
  const p = env.payload as any;
  switch (env.payload_type) {
    case "runtime.command.accepted":
      return { kind: "command_accepted", commandId: String(p?.command_id ?? "") };
    case "session.run.linked":
      return { kind: "session_run_linked", runId: String(p?.run_stream?.id ?? "") };
    case "turn.input.user":
      return { kind: "turn_input_user", prompt: String(p?.prompt ?? "") };
    case "run.lifecycle.started":
      return { kind: "run_started", prompt: String(p?.prompt ?? "") };
    case "run.output.delta":
      return { kind: "run_output_delta", text: String(p?.text ?? "") };
    case "run.terminal.completed":
    case "run.terminal.failed":
      return { kind: "run_terminal", terminal: String(p?.terminal ?? ""), text: p?.text, reason: p?.reason ?? null };
    default:
      if (env.payload_type.startsWith("task.lifecycle.")) {
        return {
          kind: "task_lifecycle",
          phase: env.payload_type.slice("task.lifecycle.".length),
          taskKind: p?.task_kind,
          summary: p?.event?.summary ?? p?.summary,
        };
      }
      return { kind: "unknown" };
  }
}
```

`packages/protocol/src/index.ts`:

```ts
export * from "./envelope.js";
export * from "./payloads.js";
export * from "./normalize.js";
export * from "./ipc.js";
```

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run packages/protocol/tests/envelope.test.ts`
Expected: PASS (3 tests). Note: if the fixture's first line is not
`command_accepted`, adjust the assertion to the real first `payload_type` from
the spike notes and record the correction in the notes.

- [ ] **Step 5: Commit**

```bash
git add packages/protocol
git commit -m "feat(protocol): CLI JSONL envelope parser with real fixtures"
```

---

### Task 4: `@muse/protocol` — normalize + IPC types

**Files:**
- Create: `packages/protocol/src/normalize.ts`, `packages/protocol/src/ipc.ts`
- Test: `packages/protocol/tests/normalize.test.ts`

**Interfaces:**
- Consumes: `Envelope`, `payloadKind` from Task 3.
- Produces (used by Tasks 5, 8, 10):
  - `type AppEvent = { type: "text_delta"; text: string } | { type: "task"; taskId: string; phase: string; taskKind?: string; summary?: string } | { type: "terminal"; status: "completed" | "failed"; text?: string; reason?: string | null } | { type: "error"; message: string; retryable: boolean }`
  - `toAppEvent(env: Envelope): AppEvent | null` (null = not renderer-relevant)
  - IPC contract: `IPC` object of channel names; `StartTurnRequest { prompt: string; workspace: string; provider: "meta" | "openrouter" | "echo"; model?: string; sessionId?: string; trusted: boolean }`; `SessionSummary { sessionId: string; title: string; workspaceRoot: string; updatedAt: number }`

- [ ] **Step 1: Write the failing test**

`packages/protocol/tests/normalize.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseEnvelopeLine, toAppEvent } from "../src/index.js";

const envs = readFileSync(new URL("./fixtures/echo-turn.jsonl", import.meta.url), "utf8")
  .split("\n").filter(Boolean).map((l) => parseEnvelopeLine(l)!);

describe("toAppEvent", () => {
  it("emits text_delta for run.output.delta", () => {
    const deltas = envs.map(toAppEvent).filter((e) => e?.type === "text_delta");
    expect(deltas.length).toBeGreaterThan(0);
    expect((deltas[0] as any).text).toContain("echo:");
  });
  it("emits terminal with status", () => {
    const terms = envs.map(toAppEvent).filter((e) => e?.type === "terminal");
    expect(terms).toHaveLength(1);
    expect((terms[0] as any).status).toBe("completed");
  });
  it("returns null for envelopes the renderer does not need", () => {
    const first = toAppEvent(envs[0]); // command_accepted
    expect(first).toBeNull();
  });
  it("maps task lifecycle to task events with phase", () => {
    const tasks = envs.map(toAppEvent).filter((e) => e?.type === "task");
    expect(tasks.length).toBeGreaterThan(0);
    for (const t of tasks) expect((t as any).phase).toBeTypeOf("string");
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run packages/protocol/tests/normalize.test.ts`
Expected: FAIL — `toAppEvent` is not exported.

- [ ] **Step 3: Implement**

`packages/protocol/src/normalize.ts`:

```ts
import type { Envelope } from "./envelope.js";
import { payloadKind } from "./payloads.js";

export type AppEvent =
  | { type: "text_delta"; text: string }
  | { type: "task"; taskId: string; phase: string; taskKind?: string; summary?: string }
  | { type: "terminal"; status: "completed" | "failed"; text?: string; reason?: string | null }
  | { type: "error"; message: string; retryable: boolean };

export function toAppEvent(env: Envelope): AppEvent | null {
  const p = payloadKind(env);
  switch (p.kind) {
    case "run_output_delta":
      return { type: "text_delta", text: p.text };
    case "run_terminal":
      return { type: "terminal", status: p.terminal === "completed" ? "completed" : "failed", text: p.text, reason: p.reason };
    case "task_lifecycle":
      return { type: "task", taskId: env.id, phase: p.phase, taskKind: p.taskKind, summary: p.summary };
    default:
      return null;
  }
}
```

`packages/protocol/src/ipc.ts`:

```ts
import type { AppEvent } from "./normalize.js";

export const IPC = {
  startTurn: "session:start-turn",
  cancelTurn: "session:cancel-turn",
  event: "session:event",          // main -> renderer, AppEvent
  exit: "session:exit",            // main -> renderer, { code: number | null; stderrTail: string }
  listSessions: "history:list",
  exportSession: "history:export",
  getSettings: "settings:get",
  setSettings: "settings:set",
  channelStatus: "updates:channel-status",
  checkCliUpdate: "updates:check-cli",
  appUpdateCheck: "updates:app-check",
  voiceStart: "voice:start",
  voiceStop: "voice:stop",
  voiceTranscript: "voice:transcript", // main -> renderer, { text: string; final: boolean }
} as const;

export type ProviderMode = "meta" | "openrouter" | "echo";

export interface StartTurnRequest {
  prompt: string;
  workspace: string;
  provider: ProviderMode;
  model?: string;
  sessionId?: string;
  trusted: boolean;
}

export interface SessionSummary {
  sessionId: string;
  title: string;
  workspaceRoot: string;
  updatedAt: number;
}

export interface AppSettings {
  provider: ProviderMode;
  model?: string;
  openrouterKey?: string; // write-only over IPC; stored via safeStorage
  workspace: string;
}

export interface ChannelInfo {
  channel: string;
  version: string;
  urgency: "none" | "encouraged" | "must_download";
  notificationText: string;
  installedVersion: string;
  updateAvailable: boolean;
}

export type { AppEvent };
```

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run packages/protocol/tests/normalize.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/protocol
git commit -m "feat(protocol): AppEvent normalization + IPC contract"
```

---

### Task 5: SessionRunner — spawn and stream the CLI

**Files:**
- Create: `apps/desktop/src/main/cli-locator.ts`, `apps/desktop/src/main/session-runner.ts`
- Test: `apps/desktop/tests/session-runner.test.ts`

**Interfaces:**
- Consumes: `StartTurnRequest`, `toAppEvent`, `parseEnvelopeLine` (Tasks 3–4).
- Produces (used by Task 8 `ipc.ts`):
  - `locateMuse(): Promise<string>` — `PATH` lookup, then `~/.local/bin/muse`; throws `MuseNotFoundError`
  - `class SessionRunner { constructor(opts: { onEvent: (e: AppEvent) => void; onExit: (code: number | null, stderrTail: string) => void }); startTurn(req: StartTurnRequest, env: NodeJS.ProcessEnv): Promise<void>; cancel(): void; readonly running: boolean }`

- [ ] **Step 1: Write the failing test (integration — uses the real CLI, echo provider, offline)**

`apps/desktop/tests/session-runner.test.ts`:

```ts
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
    expect(events.at(-1)).toMatchObject({ type: "terminal", status: "completed" });
    expect(exitCode).toBe(0);
  }, 30_000);
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run apps/desktop/tests/session-runner.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Implement**

`apps/desktop/src/main/cli-locator.ts`:

```ts
import { access } from "node:fs/promises";
import { delimiter, join } from "node:path";
import { homedir } from "node:os";

export class MuseNotFoundError extends Error {
  constructor() { super("Muse Code CLI not found. Install: curl -fsSL https://dev.meta.ai/install.sh | bash"); }
}

export async function locateMuse(): Promise<string> {
  const candidates = [
    ...(process.env.PATH ?? "").split(delimiter).map((d) => join(d, "muse")),
    join(homedir(), ".local", "bin", "muse"),
  ];
  for (const c of candidates) {
    try { await access(c); return c; } catch { /* next */ }
  }
  throw new MuseNotFoundError();
}
```

`apps/desktop/src/main/session-runner.ts`:

```ts
import { spawn, type ChildProcess } from "node:child_process";
import { createInterface } from "node:readline";
import { parseEnvelopeLine, toAppEvent, type AppEvent, type StartTurnRequest } from "@muse/protocol";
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

  async startTurn(req: StartTurnRequest, env: NodeJS.ProcessEnv): Promise<void> {
    if (this.child) throw new Error("turn already running");
    const bin = await locateMuse();
    const args = ["exec", "--json", "--workspace", req.workspace];
    if (req.provider === "echo") args.push("--provider", "echo");
    if (req.provider === "openrouter") {
      args.push("--provider", "meta", "--base-url", env.MUSE_ADAPTER_URL!);
    }
    if (req.model) args.push("--model", req.model);
    if (req.sessionId) args.push("--session-id", req.sessionId);
    if (req.trusted) args.push("--trust-workspace", "--approval-mode", "never");
    args.push(req.prompt);

    const childEnv = { ...env };
    delete childEnv.MUSE_NO_AUTO_UPDATE; // constraint: never fight the launcher

    const stderrLines: string[] = [];
    await new Promise<void>((resolve, reject) => {
      this.child = spawn(bin, args, { env: childEnv, stdio: ["ignore", "pipe", "pipe"] });
      const rl = createInterface({ input: this.child.stdout! });
      rl.on("line", (line) => {
        const env = parseEnvelopeLine(line);
        if (!env) return; // stderr interleavings / blanks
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
```

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run apps/desktop/tests/session-runner.test.ts`
Expected: PASS (2 tests). If the echo provider emits extra terminal-ish events,
assert on the *last* terminal only (adjust test, note in spike doc).

- [ ] **Step 5: Commit**

```bash
git add apps/desktop/src/main apps/desktop/tests
git commit -m "feat(main): SessionRunner spawning muse exec with JSONL streaming"
```

---

### Task 6: OpenRouter adapter (production)

**Files:**
- Create: `apps/desktop/src/main/openrouter/translate-request.ts`, `apps/desktop/src/main/openrouter/translate-stream.ts`, `apps/desktop/src/main/openrouter/catalog.ts`, `apps/desktop/src/main/openrouter/server.ts`
- Test: `apps/desktop/tests/openrouter.test.ts`

**Interfaces:**
- Consumes: spike findings (`docs/spikes/02-openrouter-adapter.md`) — the catalog row shape and the CLI's real request body take precedence over anything assumed here.
- Produces (used by Task 8):
  - `translateRequest(body: ResponsesRequest): OpenRouterChatRequest`
  - `class ResponsesStreamTranslator { push(chunk: OpenRouterChunk): Array<[string, unknown]>; finish(usage?): Array<[string, unknown]> }` — each entry is `[sseEventName, payload]`
  - `catalogJson(models: Array<{ id: string; name: string }>): unknown`
  - `startAdapter(opts: { apiKey: string; model: string }): Promise<{ port: number; close(): Promise<void> }>`

- [ ] **Step 1: Write the failing tests**

`apps/desktop/tests/openrouter.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { translateRequest } from "../src/main/openrouter/translate-request.js";
import { ResponsesStreamTranslator } from "../src/main/openrouter/translate-stream.js";
import { catalogJson } from "../src/main/openrouter/catalog.js";

describe("translateRequest", () => {
  it("maps string input to a user message", () => {
    const r = translateRequest({ model: "m", input: "hello", stream: true });
    expect(r.messages).toEqual([{ role: "user", content: [{ type: "text", text: "hello" }] }]);
    expect(r.stream).toBe(true);
  });
  it("prepends instructions as a system message", () => {
    const r = translateRequest({ model: "m", instructions: "be terse", input: "hi" });
    expect(r.messages[0]).toEqual({ role: "system", content: "be terse" });
  });
  it("maps message items with input_text parts", () => {
    const r = translateRequest({ model: "m", input: [
      { type: "message", role: "user", content: [{ type: "input_text", text: "a" }] },
      { type: "message", role: "assistant", content: [{ type: "output_text", text: "b" }] },
    ]});
    expect(r.messages[0]).toEqual({ role: "user", content: [{ type: "text", text: "a" }] });
    expect(r.messages[1]).toEqual({ role: "assistant", content: [{ type: "text", text: "b" }] });
  });
  it("maps function tools and function_call items", () => {
    const r = translateRequest({
      model: "m",
      input: [
        { type: "function_call", call_id: "c1", name: "bash", arguments: "{\"cmd\":\"ls\"}" },
        { type: "function_call_output", call_id: "c1", output: "file.txt" },
      ],
      tools: [{ type: "function", name: "bash", description: "run", parameters: { type: "object" } }],
    });
    expect(r.tools).toEqual([{ type: "function", function: { name: "bash", description: "run", parameters: { type: "object" } } }]);
    expect(r.messages[0]).toEqual({ role: "assistant", content: null, tool_calls: [
      { id: "c1", type: "function", function: { name: "bash", arguments: "{\"cmd\":\"ls\"}" } },
    ]});
    expect(r.messages[1]).toEqual({ role: "tool", tool_call_id: "c1", content: "file.txt" });
  });
  it("maps max_output_tokens and effort", () => {
    const r = translateRequest({ model: "m", input: "x", max_output_tokens: 512, reasoning: { effort: "high" } });
    expect(r.max_tokens).toBe(512);
    expect(r.reasoning).toEqual({ effort: "high" });
  });
});

describe("ResponsesStreamTranslator", () => {
  it("emits the Responses SSE lifecycle for a text reply", () => {
    const t = new ResponsesStreamTranslator("resp_1", "m");
    const open = t.push({ id: "c1", choices: [{ delta: { role: "assistant" } }] });
    const d1 = t.push({ id: "c1", choices: [{ delta: { content: "Hel" } }] });
    const d2 = t.push({ id: "c1", choices: [{ delta: { content: "lo" } }] });
    const end = t.finish({ prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 });
    const names = [...open, ...d1, ...d2, ...end].map(([n]) => n);
    expect(names).toEqual([
      "response.created", "response.output_item.added", "response.content_part.added",
      "response.output_text.delta", "response.output_text.delta",
      "response.output_text.done", "response.content_part.done",
      "response.output_item.done", "response.completed",
    ]);
    expect(d1[0][1]).toMatchObject({ delta: "Hel" });
    expect(end.at(-1)![1]).toMatchObject({ response: { status: "completed", usage: { input_tokens: 3, output_tokens: 2, total_tokens: 5 } } });
  });
  it("emits function_call items for tool calls", () => {
    const t = new ResponsesStreamTranslator("resp_2", "m");
    t.push({ id: "c1", choices: [{ delta: { role: "assistant", tool_calls: [
      { index: 0, id: "call_9", function: { name: "bash", arguments: "" } },
    ] } }] });
    const d = t.push({ id: "c1", choices: [{ delta: { tool_calls: [
      { index: 0, function: { arguments: "{\"cmd\":" } },
    ] } }] });
    const end = t.finish();
    const names = [...d, ...end].map(([n]) => n);
    expect(names).toContain("response.function_call_arguments.delta");
    expect(names).toContain("response.function_call_arguments.done");
  });
});

describe("catalogJson", () => {
  it("matches the shape discovered in the adapter spike", () => {
    const c: any = catalogJson([{ id: "cohere/north-mini-code:free", name: "North Mini Code (free)" }]);
    // Shape source: docs/spikes/02-openrouter-adapter.md. Adjust these two
    // assertions to the *recorded* shape if it differs.
    expect(c.default_model ?? c.rows?.[0]?.id).toBeTruthy();
    expect(c.rows[0].provider).toBe("meta");
    expect(c.rows.filter((r: any) => r.id === "cohere/north-mini-code:free")).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run apps/desktop/tests/openrouter.test.ts`
Expected: FAIL — modules do not exist.

- [ ] **Step 3: Implement**

`apps/desktop/src/main/openrouter/translate-request.ts`:

```ts
// Responses API -> OpenRouter chat/completions.
// Shapes verified in docs/spikes/02-openrouter-adapter.md.
export interface ResponsesRequest {
  model: string;
  input?: unknown;
  instructions?: string;
  tools?: unknown[];
  tool_choice?: unknown;
  temperature?: number;
  top_p?: number;
  max_output_tokens?: number;
  reasoning?: { effort?: string };
  stream?: boolean;
}

export interface OpenRouterChatRequest {
  model: string;
  messages: unknown[];
  tools?: unknown[];
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  reasoning?: { effort?: string };
  stream?: boolean;
  stream_options?: { include_usage: boolean };
}

function contentParts(content: unknown): unknown[] {
  if (typeof content === "string") return [{ type: "text", text: content }];
  if (!Array.isArray(content)) return [];
  return content.map((p: any) => {
    if (p?.type === "input_text" || p?.type === "output_text" || p?.type === "text")
      return { type: "text", text: p.text ?? "" };
    if (p?.type === "input_image")
      return { type: "image_url", image_url: { url: p.image_url } };
    return { type: "text", text: "" };
  });
}

export function translateRequest(req: ResponsesRequest): OpenRouterChatRequest {
  const messages: unknown[] = [];
  if (req.instructions) messages.push({ role: "system", content: req.instructions });
  const input = typeof req.input === "string"
    ? [{ type: "message", role: "user", content: [{ type: "input_text", text: req.input }] }]
    : Array.isArray(req.input) ? req.input : [];
  for (const item of input as any[]) {
    if (item?.type === "message" || (!item?.type && item?.role)) {
      messages.push({ role: item.role ?? "user", content: contentParts(item.content) });
    } else if (item?.type === "function_call") {
      messages.push({
        role: "assistant", content: null,
        tool_calls: [{ id: item.call_id, type: "function", function: { name: item.name, arguments: item.arguments ?? "" } }],
      });
    } else if (item?.type === "function_call_output") {
      messages.push({ role: "tool", tool_call_id: item.call_id, content: typeof item.output === "string" ? item.output : JSON.stringify(item.output) });
    }
  }
  const out: OpenRouterChatRequest = {
    model: req.model,
    messages,
    stream: req.stream ?? true,
  };
  if (out.stream) out.stream_options = { include_usage: true };
  if (req.tools) out.tools = (req.tools as any[]).map((t) => ({
    type: "function",
    function: { name: t.name, description: t.description, parameters: t.parameters },
  }));
  if (req.temperature !== undefined) out.temperature = req.temperature;
  if (req.top_p !== undefined) out.top_p = req.top_p;
  if (req.max_output_tokens !== undefined) out.max_tokens = req.max_output_tokens;
  if (req.reasoning?.effort) out.reasoning = { effort: req.reasoning.effort };
  return out;
}
```

`apps/desktop/src/main/openrouter/translate-stream.ts`:

```ts
// OpenRouter chat.completion.chunk -> Responses API SSE event sequence.
type Event = [string, unknown];

export class ResponsesStreamTranslator {
  private msgId = "msg_1";
  private text = "";
  private opened = false;
  private toolOpen = new Map<number, { id: string; callId: string; name: string; args: string; itemId: string }>();

  constructor(private responseId: string, private model: string) {}

  push(chunk: any): Event[] {
    const events: Event[] = [];
    if (!this.opened) {
      this.opened = true;
      events.push(["response.created", { response: {
        id: this.responseId, object: "response", created_at: Math.floor(Date.now() / 1000),
        model: this.model, status: "in_progress", output: [],
      } }]);
    }
    const delta = chunk?.choices?.[0]?.delta ?? {};
    if (typeof delta.content === "string" && delta.content) {
      if (this.text === "") {
        events.push(["response.output_item.added", { output_index: 0, item: {
          id: this.msgId, type: "message", role: "assistant", status: "in_progress", content: [],
        } }]);
        events.push(["response.content_part.added", { item_id: this.msgId, output_index: 0, content_index: 0,
          part: { type: "output_text", text: "" } }]);
      }
      this.text += delta.content;
      events.push(["response.output_text.delta", { item_id: this.msgId, output_index: 0, content_index: 0, delta: delta.content }]);
    }
    for (const tc of delta.tool_calls ?? []) {
      const idx = tc.index ?? 0;
      if (!this.toolOpen.has(idx)) {
        const entry = { id: tc.id ?? `call_${idx}`, callId: tc.id ?? `call_${idx}`, name: tc.function?.name ?? "", args: "", itemId: `fc_${idx}` };
        this.toolOpen.set(idx, entry);
        events.push(["response.output_item.added", { output_index: idx + 1, item: {
          id: entry.itemId, type: "function_call", call_id: entry.callId, name: entry.name, arguments: "", status: "in_progress",
        } }]);
      }
      const entry = this.toolOpen.get(idx)!;
      if (tc.function?.arguments) {
        entry.args += tc.function.arguments;
        events.push(["response.function_call_arguments.delta", { item_id: entry.itemId, output_index: idx + 1, delta: tc.function.arguments }]);
      }
    }
    return events;
  }

  finish(usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }): Event[] {
    const events: Event[] = [];
    if (this.text !== "") {
      events.push(["response.output_text.done", { item_id: this.msgId, output_index: 0, content_index: 0, text: this.text }]);
      events.push(["response.content_part.done", { item_id: this.msgId, output_index: 0, content_index: 0,
        part: { type: "output_text", text: this.text } }]);
      events.push(["response.output_item.done", { output_index: 0, item: {
        id: this.msgId, type: "message", role: "assistant", status: "completed",
        content: [{ type: "output_text", text: this.text }],
      } }]);
    }
    for (const [idx, t] of this.toolOpen) {
      events.push(["response.function_call_arguments.done", { item_id: t.itemId, output_index: idx + 1, arguments: t.args }]);
      events.push(["response.output_item.done", { output_index: idx + 1, item: {
        id: t.itemId, type: "function_call", call_id: t.callId, name: t.name, arguments: t.args, status: "completed",
      } }]);
    }
    events.push(["response.completed", { response: {
      id: this.responseId, status: "completed",
      usage: {
        input_tokens: usage?.prompt_tokens ?? 0,
        output_tokens: usage?.completion_tokens ?? 0,
        total_tokens: usage?.total_tokens ?? 0,
      },
    } }]);
    return events;
  }
}
```

`apps/desktop/src/main/openrouter/catalog.ts`:

```ts
// Shape source: docs/spikes/02-openrouter-adapter.md (recorded from Meta's real
// /muse-code/models). If the spike recorded a different shape, change THIS file
// to match it and update the test.
export function catalogJson(models: Array<{ id: string; name: string }>): unknown {
  return {
    default_model: models[0]?.id,
    rows: models.map((m) => ({ id: m.id, provider: "meta", display_name: m.name })),
  };
}
```

`apps/desktop/src/main/openrouter/server.ts`:

```ts
import http from "node:http";
import { translateRequest } from "./translate-request.js";
import { ResponsesStreamTranslator } from "./translate-stream.js";
import { catalogJson } from "./catalog.js";

export const FREE_MODELS = [
  { id: "cohere/north-mini-code:free", name: "North Mini Code (free)" },
  { id: "poolside/laguna-s-2.1:free", name: "Laguna S 2.1 (free)" },
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", name: "Nemotron 3 Ultra (free)" },
  { id: "google/gemma-4-31b-it:free", name: "Gemma 4 31B (free)" },
];

function writeSse(res: http.ServerResponse, events: Array<[string, unknown]>): void {
  for (const [event, data] of events) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function startAdapter(opts: { apiKey: string; model: string }): Promise<{ port: number; close(): Promise<void> }> {
  const server = http.createServer(async (req, res) => {
    const body = await new Promise<string>((r) => {
      let b = "";
      req.on("data", (c) => (b += c));
      req.on("end", () => r(b));
    });
    if (req.method === "GET" && req.url === "/muse-code/models") {
      res.writeHead(200, { "content-type": "application/json", "x-api-version": "1.0.0" });
      return res.end(JSON.stringify(catalogJson(FREE_MODELS)));
    }
    if (req.method === "POST" && req.url === "/v1/responses") {
      const parsed = JSON.parse(body || "{}");
      parsed.model = opts.model;
      const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { authorization: `Bearer ${opts.apiKey}`, "content-type": "application/json" },
        body: JSON.stringify(translateRequest(parsed)),
      });
      if (!upstream.ok || !upstream.body) {
        const detail = await upstream.text().catch(() => "");
        res.writeHead(200, { "content-type": "text/event-stream", "x-api-version": "1.0.0" });
        writeSse(res, [["response.failed", { response: { status: "failed", error: { message: `openrouter ${upstream.status}: ${detail.slice(0, 300)}` } } }]]);
        return res.end("data: [DONE]\n\n");
      }
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", "x-api-version": "1.0.0" });
      const t = new ResponsesStreamTranslator(`resp_${Date.now()}`, opts.model);
      const decoder = new TextDecoder();
      let buffer = "";
      let usage: any;
      for await (const chunk of upstream.body as any) {
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") continue;
          const j = JSON.parse(data);
          if (j.usage) usage = j.usage;
          writeSse(res, t.push(j));
        }
      }
      writeSse(res, t.finish(usage));
      return res.end("data: [DONE]\n\n");
    }
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return {
    port: (server.address() as any).port,
    close: () => new Promise((r) => server.close(() => r())),
  };
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run apps/desktop/tests/openrouter.test.ts`
Expected: PASS (8 tests).

- [ ] **Step 5: Live-check against the real CLI (requires `OPENROUTER_API_KEY`)**

```bash
node -e "import('./apps/desktop/src/main/openrouter/server.ts').then(m => m.startAdapter({apiKey: process.env.OPENROUTER_API_KEY, model: 'cohere/north-mini-code:free'}).then(a => console.log('PORT=' + a.port)))"
META_API_KEY=dummy muse exec --provider meta --json --base-url http://127.0.0.1:$PORT \
  --model "cohere/north-mini-code:free" --workspace "$PWD" "reply with exactly: adapter ok"
```

Expected: a completed turn whose terminal text contains "adapter ok". If the CLI
complains, fix the adapter (not the CLI flags) and note the change in
`docs/spikes/02-openrouter-adapter.md`.

- [ ] **Step 6: Commit**

```bash
git add apps/desktop/src/main/openrouter apps/desktop/tests/openrouter.test.ts docs/spikes/02-openrouter-adapter.md
git commit -m "feat(main): OpenRouter Responses-API adapter with streaming translation"
```

---

### Task 7: Electron scaffold (electron-vite, window, preload)

**Files:**
- Create: `apps/desktop/electron.vite.config.ts`, `apps/desktop/src/main/index.ts`, `apps/desktop/src/main/preload.ts`, `apps/desktop/src/renderer/index.html`, `apps/desktop/src/renderer/src/main.tsx`, `apps/desktop/src/renderer/src/App.tsx`, `apps/desktop/tsconfig.json`

**Interfaces:**
- Produces: `window.muse` bridge (renderer consumes via `api.ts` in Task 9); dev command `npm run dev`.

- [ ] **Step 1: Install dependencies**

```bash
npm install -w apps/desktop electron electron-vite react react-dom zustand lucide-react
npm install -w apps/desktop -D @types/react @types/react-dom electron-builder electron-updater @tailwindcss/vite tailwindcss vite @vitejs/plugin-react
npm install -w apps/desktop @muse/protocol@*
```

- [ ] **Step 2: Write config + entry files**

`apps/desktop/electron.vite.config.ts`:

```ts
import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  main: { build: { outDir: "out/main", rollupOptions: { input: "src/main/index.ts" } } },
  preload: { build: { outDir: "out/preload", rollupOptions: { input: "src/main/preload.ts" } } },
  renderer: {
    root: "src/renderer",
    build: { outDir: "out/renderer" },
    plugins: [react(), tailwindcss()],
  },
});
```

`apps/desktop/src/main/index.ts`:

```ts
import { app, BrowserWindow } from "electron";
import { join } from "node:path";
import { registerIpc } from "./ipc.js";

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 560,
    titleBarStyle: "hiddenInset",
    trafficLightPosition: { x: 16, y: 16 },
    backgroundColor: "#1F1F22",
    webPreferences: {
      preload: join(__dirname, "../preload/preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL);
  else win.loadFile(join(__dirname, "../renderer/index.html"));
}

app.whenReady().then(() => {
  registerIpc();
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
```

`apps/desktop/src/main/preload.ts`:

```ts
import { contextBridge, ipcRenderer } from "electron";
import { IPC, type StartTurnRequest, type AppEvent } from "@muse/protocol";

contextBridge.exposeInMainWorld("muse", {
  startTurn: (req: StartTurnRequest) => ipcRenderer.invoke(IPC.startTurn, req),
  cancelTurn: () => ipcRenderer.invoke(IPC.cancelTurn),
  onEvent: (cb: (e: AppEvent) => void) => {
    const l = (_: unknown, e: AppEvent) => cb(e);
    ipcRenderer.on(IPC.event, l);
    return () => ipcRenderer.off(IPC.event, l);
  },
  onExit: (cb: (x: { code: number | null; stderrTail: string }) => void) => {
    const l = (_: unknown, x: any) => cb(x);
    ipcRenderer.on(IPC.exit, l);
    return () => ipcRenderer.off(IPC.exit, l);
  },
  listSessions: () => ipcRenderer.invoke(IPC.listSessions),
  exportSession: (sessionId: string) => ipcRenderer.invoke(IPC.exportSession, sessionId),
  getSettings: () => ipcRenderer.invoke(IPC.getSettings),
  setSettings: (s: unknown) => ipcRenderer.invoke(IPC.setSettings, s),
  channelStatus: () => ipcRenderer.invoke(IPC.channelStatus),
  checkCliUpdate: () => ipcRenderer.invoke(IPC.checkCliUpdate),
  appUpdateCheck: () => ipcRenderer.invoke(IPC.appUpdateCheck),
  voiceStart: () => ipcRenderer.invoke(IPC.voiceStart),
  voiceStop: () => ipcRenderer.invoke(IPC.voiceStop),
  onVoiceTranscript: (cb: (t: { text: string; final: boolean }) => void) => {
    const l = (_: unknown, t: any) => cb(t);
    ipcRenderer.on(IPC.voiceTranscript, l);
    return () => ipcRenderer.off(IPC.voiceTranscript, l);
  },
});
```

`apps/desktop/src/renderer/index.html`:

```html
<!doctype html>
<html class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy"
      content="default-src 'self'; style-src 'self' 'unsafe-inline' https://static.xx.fbcdn.net; font-src 'self' https://static.xx.fbcdn.net; img-src 'self' data:;" />
    <title>Muse Code</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

`apps/desktop/src/renderer/src/main.tsx`:

```tsx
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./theme/tokens.css";
import "./theme/fonts.css";
import "./theme/motion.css";

createRoot(document.getElementById("root")!).render(
  <React.StrictMode><App /></React.StrictMode>,
);
```

`apps/desktop/src/renderer/src/App.tsx` (placeholder replaced in Task 11):

```tsx
export default function App() {
  return <div className="grid place-items-center h-full text-secondary">Muse Code</div>;
}
```

`apps/desktop/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "jsx": "react-jsx",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "types": ["vite/client"]
  },
  "include": ["src", "electron.vite.config.ts"]
}
```

- [ ] **Step 3: Smoke-run**

Run: `npm run dev`
Expected: an Electron window opens with "Muse Code" centered. Quit with Cmd+Q.

Note: `src/main/ipc.ts` doesn't exist until Task 8 — for this task only, create a
stub:

```ts
// apps/desktop/src/main/ipc.ts (stub — replaced in Task 8)
export function registerIpc(): void {}
```

- [ ] **Step 4: Commit**

```bash
git add apps/desktop package.json package-lock.json
git commit -m "feat(desktop): electron-vite scaffold with window + preload bridge"
```

---

### Task 8: IPC layer + settings persistence

**Files:**
- Create: `apps/desktop/src/main/ipc.ts` (replaces stub), `apps/desktop/src/main/config-store.ts`
- Test: `apps/desktop/tests/config-store.test.ts`

**Interfaces:**
- Consumes: `SessionRunner` (Task 5), `startAdapter` (Task 6), `IPC`, `AppSettings`, `SessionSummary` (Task 4).
- Produces:
  - `loadSettings(): AppSettings`, `saveSettings(s: AppSettings): void` (app's own settings at `~/Library/Application Support/muse-code-app/settings.json`; OpenRouter key via `safeStorage` in the same file as `openrouterKeyEnc`)
  - `listSessionSummaries(): Promise<SessionSummary[]>` — reads the CLI's session index SQLite read-only
  - `registerIpc(): void` — wires all `IPC` channels; manages one `SessionRunner` + adapter lifecycle; sets `MUSE_ADAPTER_URL` + `META_API_KEY` in the child env for openrouter mode

- [ ] **Step 1: Write the failing test**

`apps/desktop/tests/config-store.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { makeSettingsStore } from "../src/main/config-store.js";

describe("settings store", () => {
  it("round-trips settings and never writes the key in plaintext", () => {
    const dir = mkdtempSync(join(tmpdir(), "muse-app-"));
    const store = makeSettingsStore(dir);
    store.save({ provider: "openrouter", workspace: "/tmp/x", openrouterKey: "sk-or-secret" });
    const loaded = store.load();
    expect(loaded.provider).toBe("openrouter");
    expect(loaded.openrouterKey).toBe("sk-or-secret");
    expect(readFileSync(join(dir, "settings.json"), "utf8")).not.toContain("sk-or-secret");
  });
  it("defaults to meta provider with cwd workspace", () => {
    const dir = mkdtempSync(join(tmpdir(), "muse-app-"));
    const s = makeSettingsStore(dir).load();
    expect(s.provider).toBe("meta");
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run apps/desktop/tests/config-store.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement**

`apps/desktop/src/main/config-store.ts`:

```ts
import { app, safeStorage } from "electron";
import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { AppSettings, SessionSummary } from "@muse/protocol";

const execFileP = promisify(execFile);

export interface SettingsStore {
  load(): AppSettings;
  save(s: AppSettings): void;
}

export function makeSettingsStore(dir: string, encrypt?: (s: string) => string, decrypt?: (s: string) => string): SettingsStore {
  const file = join(dir, "settings.json");
  const enc = encrypt ?? ((s: string) => s);
  const dec = decrypt ?? ((s: string) => s);
  return {
    load(): AppSettings {
      try {
        const j = JSON.parse(readFileSync(file, "utf8"));
        return {
          provider: j.provider ?? "meta",
          model: j.model,
          workspace: j.workspace ?? process.cwd(),
          openrouterKey: j.openrouterKeyEnc ? dec(j.openrouterKeyEnc) : undefined,
        };
      } catch {
        return { provider: "meta", workspace: process.cwd() };
      }
    },
    save(s: AppSettings): void {
      mkdirSync(dir, { recursive: true });
      const tmp = join(dir, ".settings.json.tmp");
      writeFileSync(tmp, JSON.stringify({
        provider: s.provider,
        model: s.model,
        workspace: s.workspace,
        openrouterKeyEnc: s.openrouterKey ? enc(s.openrouterKey) : undefined,
      }, null, 2));
      renameSync(tmp, file); // atomic
    },
  };
}

export function appSettingsStore(): SettingsStore {
  return makeSettingsStore(
    join(app.getPath("userData")),
    (s) => safeStorage.encryptString(s).toString("base64"),
    (s) => safeStorage.decryptString(Buffer.from(s, "base64")),
  );
}

export async function listSessionSummaries(museBin: string): Promise<SessionSummary[]> {
  // Source of truth is the CLI. `muse export --last` proves the export shape;
  // the sidebar list uses the CLI's session index via `muse export` per session
  // discovered from the index dir. Reading SQLite directly would couple us to an
  // internal schema; directory scan is stable (sessions/YYYY/MM/DD/<uuid>/).
  const { readdir } = await import("node:fs/promises");
  const { homedir } = await import("node:os");
  const root = join(homedir(), ".local", "share", "muse", "sessions");
  const out: SessionSummary[] = [];
  async function walk(dir: string, depth: number): Promise<void> {
    if (depth > 4) return;
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = join(dir, e.name);
      if (e.isDirectory()) {
        if (depth === 4) {
          out.push({ sessionId: e.name, title: e.name.slice(0, 8), workspaceRoot: "", updatedAt: 0 });
        } else await walk(p, depth + 1);
      }
    }
  }
  await walk(root, 1);
  return out;
}
```

(Note: `listSessionSummaries` returns ids only; titles arrive via `exportSession`
when opened. If the spike (Task 1) showed the SQLite index is easy to read
read-only with `better-sqlite3`, replace this with a direct query in a follow-up —
do not block the task on it.)

`apps/desktop/src/main/ipc.ts`:

```ts
import { ipcMain, BrowserWindow } from "electron";
import { IPC, type StartTurnRequest, type AppSettings } from "@muse/protocol";
import { SessionRunner } from "./session-runner.js";
import { locateMuse } from "./cli-locator.js";
import { startAdapter } from "./openrouter/server.js";
import { appSettingsStore, listSessionSummaries } from "./config-store.js";
import { channelStatus, checkCliUpdate } from "./channel-service.js";
import { checkAppUpdate } from "./updater.js";
import { voiceStart, voiceStop } from "./voice/asr-client.js";

let runner: SessionRunner | null = null;
let adapter: { port: number; close(): Promise<void> } | null = null;

function send(channel: string, payload: unknown): void {
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send(channel, payload);
}

export function registerIpc(): void {
  const settings = appSettingsStore();

  ipcMain.handle(IPC.startTurn, async (_e, req: StartTurnRequest) => {
    const env: NodeJS.ProcessEnv = { ...process.env };
    if (req.provider === "openrouter") {
      const s = settings.load();
      if (!s.openrouterKey) throw new Error("OpenRouter API key not set (Settings → Provider)");
      if (!adapter) adapter = await startAdapter({ apiKey: s.openrouterKey, model: req.model ?? "cohere/north-mini-code:free" });
      env.MUSE_ADAPTER_URL = `http://127.0.0.1:${adapter.port}`;
      env.META_API_KEY = s.openrouterKey;
    }
    runner = new SessionRunner({
      onEvent: (ev) => send(IPC.event, ev),
      onExit: (code, stderrTail) => send(IPC.exit, { code, stderrTail }),
    });
    await runner.startTurn(req, env);
  });

  ipcMain.handle(IPC.cancelTurn, () => runner?.cancel());
  ipcMain.handle(IPC.listSessions, async () => listSessionSummaries(await locateMuse()));
  ipcMain.handle(IPC.exportSession, async (_e, sessionId: string) => {
    const { execFile } = await import("node:child_process");
    const { promisify } = await import("node:util");
    const bin = await locateMuse();
    const out = `/tmp/muse-export-${sessionId}.json`;
    await promisify(execFile)(bin, ["export", "--session", sessionId, "--out", out]);
    const { readFile } = await import("node:fs/promises");
    return JSON.parse(await readFile(out, "utf8"));
  });
  ipcMain.handle(IPC.getSettings, () => settings.load());
  ipcMain.handle(IPC.setSettings, (_e, s: AppSettings) => settings.save(s));
  ipcMain.handle(IPC.channelStatus, () => channelStatus());
  ipcMain.handle(IPC.checkCliUpdate, async () => { await checkCliUpdate(); return channelStatus(); });
  ipcMain.handle(IPC.appUpdateCheck, () => checkAppUpdate());
  ipcMain.handle(IPC.voiceStart, (e) => voiceStart((t) => e.sender.send(IPC.voiceTranscript, t)));
  ipcMain.handle(IPC.voiceStop, () => voiceStop());
}
```

- [ ] **Step 4: Run to verify pass + typecheck**

Run: `npx vitest run apps/desktop/tests/config-store.test.ts && npx tsc -p apps/desktop --noEmit`
Expected: PASS; no type errors (voice/updater/channel modules land in Tasks 13–14 —
for now create three stubs exporting the referenced names throwing
`new Error("not implemented")`).

- [ ] **Step 5: Commit**

```bash
git add apps/desktop
git commit -m "feat(main): IPC layer, settings store with safeStorage, session listing"
```

---

### Task 9: Meta design system theme + UI kit

**Files:**
- Create: `apps/desktop/src/renderer/src/theme/tokens.css`, `theme/fonts.css`, `theme/motion.css`
- Create: `apps/desktop/src/renderer/src/components/ui/{Button,Badge,Card,Dialog,Popover,Switch,Tooltip}.tsx`
- Test: `apps/desktop/tests/theme.test.ts` (static checks on the token file — cheap guard against drift)

**Interfaces:**
- Produces (used by Tasks 10–12, 15): Tailwind theme tokens `bg-surface`, `bg-fill`, `text-primary`, `text-secondary`, `text-link`, `border-divider`, `bg-accent`, radii `r-chip/card/dialog`, shadows `shadow-elevated/persistent`, motion utilities `ease-responsive/organic/elastic`, `dur-hover/menu/modal`; components `<Button variant size>`, `<Badge tone>`, `<Card>`, `<Dialog open>`, `<Popover>`, `<Switch checked>`, `<Tooltip label>`.

- [ ] **Step 1: Write the failing test**

`apps/desktop/tests/theme.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/renderer/src/theme/tokens.css", import.meta.url), "utf8");

describe("Meta tokens", () => {
  it.each([
    "#0064E0", "#1F1F22", "#F2F4F6", "#111112", "#666A72",
    "#FF97E3", "#D14FE1", "#0050E2", "#00DDF4", "#23F8CC",
  ])("contains %s", (hex) => expect(css).toContain(hex));
  it("defines both light and dark schemes", () => {
    expect(css).toContain(":root");
    expect(css).toContain(".dark");
  });
  it("ships Meta motion curves", () => {
    const motion = readFileSync(new URL("../src/renderer/src/theme/motion.css", import.meta.url), "utf8");
    expect(motion).toContain("cubic-bezier(0.1, 1, 0.36, 1)");
    expect(motion).toContain("prefers-reduced-motion");
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run apps/desktop/tests/theme.test.ts`
Expected: FAIL — files missing.

- [ ] **Step 3: Implement the theme**

`apps/desktop/src/renderer/src/theme/tokens.css` (values verbatim from spec §8):

```css
@import "tailwindcss";

@theme {
  --color-surface: #ffffff;
  --color-fill: #f2f4f6;
  --color-primary-text: #111112;
  --color-secondary: #666a72;
  --color-divider: #dfe2e5;
  --color-accent: #0064e0;
  --color-link: #0064e0;
  --color-tonal-bg: #ecf5ff;
  --color-tonal-text: #0457cb;
  --color-destructive: #d31130;
  --color-success: #147b29;
  --color-tooltip: #333338;
  --color-toast: #283943;
  --color-code-bg: #272822;
  --color-selected: #dbecff;
  --radius-chip: 8px;
  --radius-card: 16px;
  --radius-dialog: 32px;
  --shadow-elevated: 0 4px 12px rgba(17, 17, 18, 0.12);
  --shadow-persistent: 0 6px 16px rgba(17, 17, 18, 0.16);
  --gradient-meta: linear-gradient(135deg, #ff97e3 0%, #d14fe1 18%, #0050e2 40%, #0050e2 60%, #00ddf4 81%, #23f8cc 100%);
}

.dark {
  --color-surface: #1f1f22;
  --color-fill: #28292c;
  --color-primary-text: #f2f4f6;
  --color-secondary: #9fa4ab;
  --color-divider: #494d53;
  --color-accent: #0064e0; /* primary buttons stay Meta Blue in dark (spec §8) */
  --color-link: #4ba9fe;
  --color-tonal-bg: #182849;
  --color-tonal-text: #78beff;
  --color-destructive: #fb7d87;
  --color-success: #3cbc22;
  --color-selected: #393a40;
}

html, body, #root { height: 100%; }
body {
  background: var(--color-surface);
  color: var(--color-primary-text);
  font-family: "Optimistic AI VF", "Optimistic VF", Montserrat, Helvetica, Arial, "Noto Sans", sans-serif;
  font-size: 15px;
  line-height: 1.2667;
}
.mono { font-family: SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
```

`apps/desktop/src/renderer/src/theme/fonts.css`:

```css
/* Dev shortcut: Meta serves these with Access-Control-Allow-Origin: * (spec §8).
   Production ships Montserrat (Meta's own declared fallback) via @fontsource. */
@font-face {
  font-family: "Optimistic VF";
  font-display: swap;
  font-weight: 200 800;
  src: url("https://static.xx.fbcdn.net/rsrc.php/yQ/r/-pkMfchyeAZ.woff2") format("woff2-variations");
}
@font-face {
  font-family: "Optimistic AI VF";
  font-display: swap;
  font-weight: 300 800;
  src: url("https://static.xx.fbcdn.net/rsrc.php/y4/r/KsNfEF_apC2.woff2") format("woff2-variations");
}
@import "@fontsource/montserrat/400.css";
@import "@fontsource/montserrat/500.css";
@import "@fontsource/montserrat/600.css";
@import "@fontsource/montserrat/700.css";
```

`apps/desktop/src/renderer/src/theme/motion.css`:

```css
:root {
  --ease-responsive: cubic-bezier(0.1, 1, 0.36, 1);
  --ease-organic: cubic-bezier(0.6, 0, 0.1, 1);
  --ease-elastic: cubic-bezier(0.17, 0.89, 0.32, 1.27);
  --dur-hover: 100ms;
  --dur-menu: 250ms;
  --dur-modal-in: 280ms;
  --dur-modal-out: 200ms;
  --dur-ambient: 2000ms;
}
.hover-fade { transition: background-color var(--dur-hover) var(--ease-responsive), opacity var(--dur-hover) linear; }
.press { transition: transform var(--dur-hover) var(--ease-responsive); }
.press:active { transform: scale(0.97); }
.pop-in { animation: pop-in var(--dur-menu) var(--ease-responsive) both; }
@keyframes pop-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
.modal-in { animation: modal-in var(--dur-modal-in) var(--ease-organic) both; }
@keyframes modal-in {
  from { opacity: 0; transform: scale(0.96); }
  to { opacity: 1; transform: scale(1); }
}
.meta-ring {
  background: conic-gradient(from var(--ring-a, 0deg),
    #ff97e3, #d14fe1, #0050e2, #00ddf4, #23f8cc, #00ddf4, #0050e2, #d14fe1, #ff97e3);
  animation: meta-spin var(--dur-ambient) linear infinite;
}
@property --ring-a { syntax: "<angle>"; initial-value: 0deg; inherits: false; }
@keyframes meta-spin { to { --ring-a: 360deg; } }
@media (prefers-reduced-motion: reduce) {
  .meta-ring { animation: none; }
  .pop-in, .modal-in { animation-duration: 80ms; }
}
```

- [ ] **Step 4: Implement the UI kit**

Each component is small. `ui/Button.tsx`:

```tsx
import { type ButtonHTMLAttributes } from "react";
import { clsx } from "./clsx";

type Variant = "primary" | "secondary" | "tonal" | "ghost";
type Size = "sm" | "md" | "lg";

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] rounded-2xl gap-1",
  md: "h-9 px-4 text-[15px] rounded-[18px] gap-1",
  lg: "h-11 px-5 text-[15px] rounded-[22px] gap-1",
};
const variants: Record<Variant, string> = {
  primary: "bg-accent text-[#F2F4F6] hover:bg-[#0457CB]",
  secondary: "border border-divider text-primary-text hover:bg-fill",
  tonal: "bg-tonal-bg text-tonal-text hover:opacity-90",
  ghost: "text-link hover:bg-fill",
};

export function Button({ variant = "primary", size = "md", className, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      className={clsx("inline-flex items-center justify-center font-medium hover-fade press disabled:opacity-40 disabled:pointer-events-none", sizes[size], variants[variant], className)}
      {...rest}
    />
  );
}
```

`ui/clsx.ts`:

```ts
export function clsx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
```

`ui/Badge.tsx`:

```tsx
import { type ReactNode } from "react";
import { clsx } from "./clsx";

const tones = {
  info: "bg-[#DBECFF] text-[#0457CB] dark:bg-[#182849] dark:text-[#78BEFF]",
  success: "bg-[#DAF0D4] text-[#147B29] dark:bg-[#14301A] dark:text-[#3CBC22]",
  critical: "bg-[#FEE4E6] text-[#D31130]",
  neutral: "bg-fill text-secondary",
} as const;

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={clsx("inline-flex items-center rounded-[20px] px-2 py-0.5 text-[11px] font-medium", tones[tone])}>{children}</span>;
}
```

`ui/Card.tsx`:

```tsx
import { type HTMLAttributes } from "react";
import { clsx } from "./clsx";

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx("rounded-card bg-surface border border-divider p-4 shadow-elevated", className)} {...rest} />;
}
```

`ui/Dialog.tsx`:

```tsx
import { type ReactNode } from "react";

export function Dialog({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center">
      <div className="absolute inset-0 bg-black/40" style={{ transition: "opacity 200ms linear" }} onClick={onClose} />
      <div className="relative modal-in rounded-dialog bg-surface p-6 shadow-persistent max-w-lg w-full">{children}</div>
    </div>
  );
}
```

`ui/Popover.tsx`:

```tsx
import { type ReactNode, useEffect, useRef, useState } from "react";
import { clsx } from "./clsx";

export function Popover({ trigger, children, align = "start" }: {
  trigger: ReactNode; children: ReactNode; align?: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div className={clsx("absolute z-40 bottom-full mb-2 pop-in rounded-card bg-surface border border-divider shadow-elevated p-1 min-w-44",
          align === "end" ? "right-0" : "left-0")}>{children}</div>
      )}
    </div>
  );
}
```

`ui/Switch.tsx`:

```tsx
import { clsx } from "./clsx";

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx("w-9 h-5 rounded-full p-0.5 transition-colors duration-100",
        checked ? "bg-accent" : "bg-[#8C939B] dark:bg-[#666A72]")}>
      <span className={clsx("block w-4 h-4 rounded-full bg-white transition-transform duration-100",
        checked && "translate-x-4")} />
    </button>
  );
}
```

`ui/Tooltip.tsx`:

```tsx
import { type ReactNode } from "react";

export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="relative group inline-flex">
      {children}
      <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1 whitespace-nowrap
        rounded-card bg-tooltip px-3 py-1.5 text-[13px] text-white opacity-0 group-hover:opacity-100 transition-opacity duration-100">
        {label}
      </span>
    </span>
  );
}
```

- [ ] **Step 5: Run tests + dev sanity**

Run: `npx vitest run apps/desktop/tests/theme.test.ts && npm install -w apps/desktop @fontsource/montserrat && npm run dev`
Expected: tests PASS; window renders in the Meta dark surface with Optimistic/Montserrat type.

- [ ] **Step 6: Commit**

```bash
git add apps/desktop/src/renderer apps/desktop/tests/theme.test.ts
git commit -m "feat(ui): Meta design tokens, motion system, and UI kit"
```

---

### Task 10: Renderer store + typed bridge client

**Files:**
- Create: `apps/desktop/src/renderer/src/api.ts`, `apps/desktop/src/renderer/src/store.ts`
- Test: `apps/desktop/tests/store.test.ts` (zustand store logic, no DOM)

**Interfaces:**
- Consumes: `window.muse` (Task 7), `AppEvent`, `SessionSummary`, `AppSettings`, `ChannelInfo` (Task 4).
- Produces (used by Tasks 11–12, 15):
  - `useApp` zustand store: `{ settings, sessions, activeSessionId, turns: Turn[], streaming: boolean, send(prompt): Promise<void>, openSession(id): Promise<void>, newChat(): void, loadSettings(): Promise<void>, saveSettings(s): Promise<void> }`
  - `interface Turn { id: string; prompt: string; text: string; tasks: Array<{ id: string; phase: string; summary?: string }>; status: "running" | "completed" | "failed"; stderrTail?: string }`

- [ ] **Step 1: Write the failing test**

`apps/desktop/tests/store.test.ts`:

```ts
import { describe, it, expect, beforeEach } from "vitest";
import { createAppStore } from "../src/renderer/src/store.js";
import type { AppEvent } from "@muse/protocol";

function fakeBridge(events: AppEvent[] = []) {
  return {
    startTurn: async () => { for (const e of events) store._apply(e); },
    cancelTurn: async () => {},
    onEvent: () => () => {},
    onExit: () => () => {},
    listSessions: async () => [],
    exportSession: async () => ({}),
    getSettings: async () => ({ provider: "echo", workspace: "/tmp" }),
    setSettings: async () => {},
    channelStatus: async () => null,
    checkCliUpdate: async () => null,
    appUpdateCheck: async () => null,
    voiceStart: async () => {},
    voiceStop: async () => {},
    onVoiceTranscript: () => () => {},
  };
}

let store: ReturnType<typeof createAppStore>;

describe("app store", () => {
  beforeEach(() => { store = createAppStore(fakeBridge() as any); });

  it("appends deltas to the running turn", async () => {
    await store.getState().send("hi");
    store.getState()._apply({ type: "text_delta", text: "echo: hi" });
    store.getState()._apply({ type: "terminal", status: "completed" });
    const t = store.getState().turns[0];
    expect(t.text).toBe("echo: hi");
    expect(t.status).toBe("completed");
    expect(store.getState().streaming).toBe(false);
  });

  it("marks the turn failed on terminal failed and keeps stderr", async () => {
    await store.getState().send("boom");
    store.getState()._apply({ type: "terminal", status: "failed", reason: "provider error" });
    expect(store.getState().turns[0].status).toBe("failed");
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run apps/desktop/tests/store.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement**

`apps/desktop/src/renderer/src/api.ts`:

```ts
import type { AppEvent, AppSettings, SessionSummary, ChannelInfo, StartTurnRequest } from "@muse/protocol";

export interface MuseBridge {
  startTurn(req: StartTurnRequest): Promise<void>;
  cancelTurn(): Promise<void>;
  onEvent(cb: (e: AppEvent) => void): () => void;
  onExit(cb: (x: { code: number | null; stderrTail: string }) => void): () => void;
  listSessions(): Promise<SessionSummary[]>;
  exportSession(sessionId: string): Promise<unknown>;
  getSettings(): Promise<AppSettings>;
  setSettings(s: AppSettings): Promise<void>;
  channelStatus(): Promise<ChannelInfo | null>;
  checkCliUpdate(): Promise<ChannelInfo | null>;
  appUpdateCheck(): Promise<unknown>;
  voiceStart(): Promise<void>;
  voiceStop(): Promise<void>;
  onVoiceTranscript(cb: (t: { text: string; final: boolean }) => void): () => void;
}

export const api: MuseBridge = (window as any).muse;
```

`apps/desktop/src/renderer/src/store.ts`:

```ts
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import type { AppEvent, AppSettings, SessionSummary } from "@muse/protocol";
import { api, type MuseBridge } from "./api";

export interface TurnTask { id: string; phase: string; summary?: string; taskKind?: string }
export interface Turn {
  id: string;
  prompt: string;
  text: string;
  tasks: TurnTask[];
  status: "running" | "completed" | "failed";
  stderrTail?: string;
}

export interface AppState {
  settings: AppSettings | null;
  sessions: SessionSummary[];
  activeSessionId: string | null;
  turns: Turn[];
  streaming: boolean;
  _apply(e: AppEvent): void;
  send(prompt: string): Promise<void>;
  newChat(): void;
  loadSettings(): Promise<void>;
  saveSettings(s: AppSettings): Promise<void>;
  refreshSessions(): Promise<void>;
}

export function createAppStore(bridge: MuseBridge) {
  let offEvent: (() => void) | null = null;
  let offExit: (() => void) | null = null;

  const store = createStore<AppState>((set, get) => ({
    settings: null,
    sessions: [],
    activeSessionId: null,
    turns: [],
    streaming: false,

    _apply(e: AppEvent) {
      set((s) => {
        const turns = [...s.turns];
        const cur = { ...turns[turns.length - 1] };
        if (e.type === "text_delta") cur.text += e.text;
        else if (e.type === "task") {
          const tasks = [...cur.tasks];
          const i = tasks.findIndex((t) => t.id === e.taskId);
          const next = { id: e.taskId, phase: e.phase, summary: e.summary, taskKind: e.taskKind };
          if (i >= 0) tasks[i] = { ...tasks[i], ...next }; else tasks.push(next);
          cur.tasks = tasks;
        } else if (e.type === "terminal") {
          cur.status = e.status;
          if (e.text && !cur.text) cur.text = e.text;
        }
        turns[turns.length - 1] = cur;
        return { turns, streaming: e.type === "terminal" ? false : s.streaming };
      });
    },

    async send(prompt: string) {
      const s = get();
      if (s.streaming || !s.settings) return;
      set({
        streaming: true,
        turns: [...s.turns, { id: crypto.randomUUID(), prompt, text: "", tasks: [], status: "running" }],
      });
      offEvent?.(); offExit?.();
      offEvent = bridge.onEvent((e) => get()._apply(e));
      offExit = bridge.onExit(({ code, stderrTail }) => {
        if (code !== 0) {
          set((st) => {
            const turns = [...st.turns];
            const cur = { ...turns[turns.length - 1] };
            if (cur.status === "running") cur.status = "failed";
            cur.stderrTail = stderrTail;
            turns[turns.length - 1] = cur;
            return { turns, streaming: false };
          });
        }
      });
      await bridge.startTurn({
        prompt,
        workspace: s.settings.workspace,
        provider: s.settings.provider,
        model: s.settings.model,
        sessionId: s.activeSessionId ?? undefined,
        trusted: false,
      });
    },

    newChat() {
      set({ activeSessionId: null, turns: [] });
    },
    async loadSettings() { set({ settings: await bridge.getSettings() }); },
    async saveSettings(s: AppSettings) { await bridge.setSettings(s); set({ settings: s }); },
    async refreshSessions() { set({ sessions: await bridge.listSessions() }); },
  }));

  return store;
}

export const appStore = createAppStore(api);
export function useApp<T>(sel: (s: AppState) => T): T {
  return useStore(appStore, sel);
}
```

Note: store creation is split (`createAppStore` for tests, `appStore` singleton for
the app) so tests inject a fake bridge.

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run apps/desktop/tests/store.test.ts`
Expected: PASS (2 tests). Fix: in the test, `store` is assigned in `beforeEach` but
`fakeBridge` references it — reorder so `fakeBridge` calls `store.getState()._apply(...)`
inside `startTurn` (adjust the test code accordingly when wiring; the assertion
contract stays).

- [ ] **Step 5: Commit**

```bash
git add apps/desktop/src/renderer/src/api.ts apps/desktop/src/renderer/src/store.ts apps/desktop/tests/store.test.ts
git commit -m "feat(renderer): zustand app store + typed bridge client"
```

---

### Task 11: Chat UI (sidebar, messages, composer, task cards, thinking ring, empty state)

**Files:**
- Create: `apps/desktop/src/renderer/src/components/{Sidebar,ChatView,MessageList,TaskCard,Composer,ThinkingRing,EmptyState}.tsx`
- Modify: `apps/desktop/src/renderer/src/App.tsx`

**Interfaces:**
- Consumes: `useApp` store + `Turn`/`TurnTask` (Task 10), UI kit (Task 9).
- Produces: the main app shell. `<Composer onSend(p: string)>` exposes the text
  input reused by voice (Task 14) via `value/onChange` props.

- [ ] **Step 1: Sidebar.tsx**

```tsx
import { Plus, Settings } from "lucide-react";
import { useApp } from "../store";
import { Button } from "./ui/Button";

export function Sidebar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const sessions = useApp((s) => s.sessions);
  const activeId = useApp((s) => s.activeSessionId);
  const newChat = useApp((s) => s.newChat);
  return (
    <aside className="w-[280px] shrink-0 h-full flex flex-col border-r border-divider bg-surface pt-12">
      <div className="px-3 pb-3">
        <Button className="w-full" onClick={newChat}>
          <Plus size={16} strokeWidth={1.5} /> New chat
        </Button>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 space-y-0.5">
        {sessions.map((s) => (
          <button key={s.sessionId}
            className={`w-full text-left min-h-[52px] px-3 rounded-card hover-fade flex items-center
              ${s.sessionId === activeId ? "bg-selected text-link" : "hover:bg-fill"}`}>
            <span className="truncate text-[15px]">{s.title}</span>
          </button>
        ))}
      </nav>
      <div className="p-3 border-t border-divider">
        <Button variant="ghost" className="w-full justify-start" onClick={onOpenSettings}>
          <Settings size={16} strokeWidth={1.5} /> Settings
        </Button>
      </div>
    </aside>
  );
}
```

- [ ] **Step 2: ThinkingRing.tsx**

```tsx
export function ThinkingRing({ size = 20 }: { size?: number }) {
  return (
    <span className="relative inline-block" style={{ width: size, height: size }}>
      <span className="meta-ring absolute inset-0 rounded-full blur-[6px] opacity-70" />
      <span className="meta-ring absolute inset-0 rounded-full" />
      <span className="absolute inset-[28%] rounded-full bg-surface" />
    </span>
  );
}
```

- [ ] **Step 3: TaskCard.tsx**

```tsx
import { useState } from "react";
import { ChevronDown, ChevronRight, Wrench } from "lucide-react";
import type { TurnTask } from "../store";

export function TaskCard({ task }: { task: TurnTask }) {
  const [open, setOpen] = useState(false);
  const done = task.phase === "completed";
  return (
    <div className="rounded-card border border-divider bg-fill/50 px-3 py-2 my-1">
      <button className="flex items-center gap-2 w-full text-left" onClick={() => setOpen(!open)}>
        {open ? <ChevronDown size={14} strokeWidth={1.5} /> : <ChevronRight size={14} strokeWidth={1.5} />}
        <Wrench size={14} strokeWidth={1.5} className="text-secondary" />
        <span className="text-[13px] font-medium">{task.taskKind ?? "task"}</span>
        <span className={`ml-auto text-[11px] ${done ? "text-success" : "text-secondary"}`}>{task.phase}</span>
      </button>
      {open && task.summary && <p className="mt-2 text-[13px] text-secondary whitespace-pre-wrap">{task.summary}</p>}
    </div>
  );
}
```

- [ ] **Step 4: MessageList.tsx**

```tsx
import { useEffect, useRef } from "react";
import { useApp, type Turn } from "../store";
import { TaskCard } from "./TaskCard";
import { ThinkingRing } from "./ThinkingRing";

function TurnView({ turn }: { turn: Turn }) {
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <div className="max-w-[75%] rounded-card bg-fill px-4 py-2.5 text-[15px]">{turn.prompt}</div>
      </div>
      <div className="space-y-2">
        {turn.tasks.map((t) => <TaskCard key={t.id} task={t} />)}
        {turn.text && <div className="text-[15px] whitespace-pre-wrap leading-[1.5]">{turn.text}</div>}
        {turn.status === "running" && !turn.text && (
          <div className="flex items-center gap-2 text-secondary text-[13px]">
            <ThinkingRing /> Thinking…
          </div>
        )}
        {turn.status === "failed" && (
          <div className="rounded-card border border-destructive/40 bg-[#FFF0F2] dark:bg-transparent px-4 py-3">
            <p className="text-destructive text-[13px] font-medium">Turn failed</p>
            {turn.stderrTail && <pre className="mono mt-2 text-[12px] text-secondary whitespace-pre-wrap">{turn.stderrTail}</pre>}
          </div>
        )}
      </div>
    </div>
  );
}

export function MessageList() {
  const turns = useApp((s) => s.turns);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.scrollTo({ top: ref.current.scrollHeight }); }, [turns]);
  return (
    <div ref={ref} className="flex-1 overflow-y-auto">
      <div className="max-w-[768px] mx-auto px-4 py-8 space-y-8">
        {turns.map((t) => <TurnView key={t.id} turn={t} />)}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Composer.tsx**

```tsx
import { useState, type KeyboardEvent } from "react";
import { ArrowUp, Mic, Plus } from "lucide-react";
import { useApp } from "../store";
import { Tooltip } from "./ui/Tooltip";

export function Composer({ onMic }: { onMic: () => void }) {
  const [text, setText] = useState("");
  const streaming = useApp((s) => s.streaming);
  const send = useApp((s) => s.send);
  const canSend = text.trim().length > 0 && !streaming;

  function submit(): void {
    if (!canSend) return;
    void send(text.trim());
    setText("");
  }
  function onKey(e: KeyboardEvent<HTMLTextAreaElement>): void {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); }
  }

  return (
    <div className="px-4 pb-4">
      <div className="max-w-[768px] mx-auto rounded-card bg-fill flex items-end gap-1 p-2">
        <Tooltip label="Attachments (soon)">
          <button className="h-9 w-9 grid place-items-center rounded-full hover-fade hover:bg-black/5 dark:hover:bg-white/10 text-secondary">
            <Plus size={18} strokeWidth={1.5} />
          </button>
        </Tooltip>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          rows={1}
          placeholder="Ask Muse Code anything…"
          className="flex-1 bg-transparent resize-none outline-none px-2 py-2 text-[15px] font-medium placeholder:text-secondary"
        />
        <Tooltip label="Voice input">
          <button onClick={onMic}
            className="h-9 w-9 grid place-items-center rounded-full hover-fade hover:bg-black/5 dark:hover:bg-white/10 text-secondary">
            <Mic size={18} strokeWidth={1.5} />
          </button>
        </Tooltip>
        <button onClick={submit} disabled={!canSend}
          className="h-9 w-9 grid place-items-center rounded-full press transition-colors duration-100
            bg-accent text-[#F2F4F6] disabled:bg-[#9FA4AB] disabled:dark:bg-[#666A72]">
          <ArrowUp size={18} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: EmptyState.tsx**

```tsx
import { ThinkingRing } from "./ThinkingRing";
import { useApp } from "../store";

const SUGGESTIONS = [
  "Explain this codebase to me",
  "Find and fix a flaky test",
  "Refactor the largest file into modules",
  "Add dark mode support",
];

export function EmptyState() {
  const send = useApp((s) => s.send);
  return (
    <div className="flex-1 grid place-items-center">
      <div className="text-center space-y-6 max-w-md">
        <div className="flex justify-center"><ThinkingRing size={56} /></div>
        <h1 className="text-2xl font-semibold">What are we building today?</h1>
        <div className="flex flex-wrap justify-center gap-2">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => void send(s)}
              className="rounded-chip border border-divider px-3 py-1.5 text-[13px] hover-fade hover:bg-fill press">
              {s}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 7: ChatView.tsx + App.tsx**

`ChatView.tsx`:

```tsx
import { useState } from "react";
import { useApp } from "../store";
import { MessageList } from "./MessageList";
import { EmptyState } from "./EmptyState";
import { Composer } from "./Composer";
import { PaymentBanner } from "./PaymentBanner";
import { UpdateNag } from "./UpdateNag";
import { TierBadge } from "./TierBadge";
import { ModelPicker } from "./ModelPicker";

export function ChatView() {
  const hasTurns = useApp((s) => s.turns.length > 0);
  const [listening, setListening] = useState(false);
  return (
    <div className="flex-1 flex flex-col h-full min-w-0">
      <header className="h-[52px] shrink-0 flex items-center gap-3 px-4 border-b border-divider"
        style={{ WebkitAppRegion: "drag" } as any}>
        <div style={{ WebkitAppRegion: "no-drag" } as any} className="flex items-center gap-3 ml-auto">
          <TierBadge />
          <ModelPicker />
        </div>
      </header>
      <PaymentBanner />
      <UpdateNag />
      {hasTurns ? <MessageList /> : <EmptyState />}
      <Composer onMic={() => setListening(!listening)} />
    </div>
  );
}
```

`App.tsx`:

```tsx
import { useEffect, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { ChatView } from "./components/ChatView";
import { SettingsDialog } from "./components/SettingsDialog";
import { useApp } from "./store";

export default function App() {
  const loadSettings = useApp((s) => s.loadSettings);
  const refreshSessions = useApp((s) => s.refreshSessions);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => {
    void loadSettings().then(() => refreshSessions());
  }, [loadSettings, refreshSessions]);
  return (
    <div className="flex h-full">
      <Sidebar onOpenSettings={() => setSettingsOpen(true)} />
      <ChatView />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
```

For this task, `PaymentBanner`, `UpdateNag`, `TierBadge`, `ModelPicker`,
`SettingsDialog` are stubs returning `null` (replaced in Tasks 12 and 15):

```tsx
// stub pattern for each of the five components
export function PaymentBanner() { return null; }
```

- [ ] **Step 8: Dev-run against echo**

Run: `npm run dev`, set provider to `echo` by hand in the app settings file (or
temporarily default it), send a prompt.
Expected: streamed `echo:` reply with the thinking ring, Meta-styled surfaces.
Then: `npx tsc -p apps/desktop --noEmit` — no errors.

- [ ] **Step 9: Commit**

```bash
git add apps/desktop/src/renderer
git commit -m "feat(renderer): chat UI — sidebar, streaming messages, composer, task cards"
```

---

### Task 12: Model picker, tier badge, payment banner, update nag

**Files:**
- Create: `apps/desktop/src/renderer/src/components/{ModelPicker,TierBadge,PaymentBanner,UpdateNag}.tsx` (replace stubs)
- Create: `apps/desktop/src/main/channel-service.ts` (replaces Task 8 stub)
- Test: `apps/desktop/tests/channel-service.test.ts`

**Interfaces:**
- Consumes: bridge (Task 7), store (Task 10).
- Produces:
  - `channelStatus(): Promise<ChannelInfo>` — fetches `https://api.meta.ai/muse-code/channels/muse-stable`, reads installed version from `~/.local/bin/.muse-version`
  - `checkCliUpdate(): Promise<void>` — spawns `muse --version` with `MUSE_SYNC_UPDATE=1` in env
  - `listModels(): Promise<Array<{ id: string; contributor: boolean; label: string }>>` — derived from the provider mode: openrouter → adapter catalog; meta → CLI catalog probe (`muse exec` error path is *not* used; instead the picker calls the same `/muse-code/models` endpoint the CLI uses, with the stored credential read locally — never leaving the machine)

- [ ] **Step 1: Write the failing test**

`apps/desktop/tests/channel-service.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { parseChannel } from "../src/main/channel-service.js";

describe("parseChannel", () => {
  it("parses the real channel manifest shape", () => {
    const c = parseChannel({
      channel: "muse-stable", version: "0.1.0-R708.1", urgency: "none",
      notification_text: "", state: "public",
    }, "0.1.0-R708.1");
    expect(c.updateAvailable).toBe(false);
    expect(c.urgency).toBe("none");
  });
  it("flags updateAvailable when versions differ", () => {
    const c = parseChannel({ channel: "muse-stable", version: "0.2.0-R800", urgency: "encouraged", notification_text: "Update!" }, "0.1.0-R708.1");
    expect(c.updateAvailable).toBe(true);
    expect(c.notificationText).toBe("Update!");
  });
  it("treats unknown urgency as none", () => {
    const c = parseChannel({ channel: "muse-stable", version: "x", urgency: "scream" }, "y");
    expect(c.urgency).toBe("none");
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run apps/desktop/tests/channel-service.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement channel-service.ts**

```ts
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { ChannelInfo } from "@muse/protocol";
import { locateMuse } from "./cli-locator.js";

const CHANNEL_URL = "https://api.meta.ai/muse-code/channels/muse-stable";

export function parseChannel(json: any, installedVersion: string): ChannelInfo {
  const urgency = ["none", "encouraged", "must_download"].includes(json?.urgency) ? json.urgency : "none";
  return {
    channel: String(json?.channel ?? "muse-stable"),
    version: String(json?.version ?? ""),
    urgency,
    notificationText: String(json?.notification_text ?? ""),
    installedVersion,
    updateAvailable: !!json?.version && json.version !== installedVersion,
  };
}

export async function channelStatus(): Promise<ChannelInfo> {
  const installed = (await readFile(join(homedir(), ".local", "bin", ".muse-version"), "utf8")).trim();
  const res = await fetch(CHANNEL_URL);
  if (!res.ok) throw new Error(`channel fetch failed: ${res.status}`);
  return parseChannel(await res.json(), installed);
}

export async function checkCliUpdate(): Promise<void> {
  const bin = await locateMuse();
  await promisify(execFile)(bin, ["--version"], {
    env: { ...process.env, MUSE_SYNC_UPDATE: "1" },
    timeout: 120_000,
  });
}
```

- [ ] **Step 4: Implement the four components**

`TierBadge.tsx`:

```tsx
import { Badge } from "./ui/Badge";
import { useApp } from "../store";

export function TierBadge() {
  const settings = useApp((s) => s.settings);
  if (!settings) return null;
  if (settings.provider === "echo") return <Badge tone="neutral">echo · offline</Badge>;
  if (settings.provider === "openrouter") return <Badge tone="neutral">openrouter · free test</Badge>;
  const contributor = settings.model?.includes("-contributor");
  return contributor
    ? <Badge tone="info">Contributor · helps improve Meta products</Badge>
    : <Badge tone="info">Standard · not used for training</Badge>;
}
```

`ModelPicker.tsx`:

```tsx
import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Popover } from "./ui/Popover";
import { useApp } from "../store";
import { api } from "../api";

interface ModelRow { id: string; contributor: boolean; label: string }

export function ModelPicker() {
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  const [models, setModels] = useState<ModelRow[]>([]);
  useEffect(() => {
    if (settings?.provider === "openrouter") {
      setModels([
        { id: "cohere/north-mini-code:free", contributor: false, label: "North Mini Code (free)" },
        { id: "poolside/laguna-s-2.1:free", contributor: false, label: "Laguna S 2.1 (free)" },
        { id: "nvidia/nemotron-3-ultra-550b-a55b:free", contributor: false, label: "Nemotron 3 Ultra (free)" },
        { id: "google/gemma-4-31b-it:free", contributor: false, label: "Gemma 4 31B (free)" },
      ]);
    } else if (settings?.provider === "meta") {
      api.exportSession("__models__").catch(() => {}); // placeholder removed below
      fetch("https://api.meta.ai/muse-code/models", { headers: { "x-api-version": "1.0.0" } })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          const rows = j?.rows ?? [];
          setModels(rows.map((r: any) => ({
            id: r.id,
            contributor: String(r.id).includes("-contributor"),
            label: r.display_name ?? r.id,
          })));
        })
        .catch(() => setModels([]));
    } else {
      setModels([]);
    }
  }, [settings?.provider]);

  if (!settings || settings.provider === "echo" || models.length === 0) return null;
  const current = settings.model ?? models[0]?.id;
  return (
    <Popover align="end" trigger={
      <button className="flex items-center gap-1 rounded-card px-3 h-8 text-[13px] font-medium hover-fade hover:bg-fill">
        {models.find((m) => m.id === current)?.label ?? current}
        <ChevronDown size={14} strokeWidth={1.5} />
      </button>
    }>
      {models.map((m) => (
        <button key={m.id}
          onClick={() => void saveSettings({ ...settings, model: m.id })}
          className="w-full text-left min-h-[44px] px-3 rounded-[12px] hover-fade hover:bg-fill">
          <div className="text-[13px] font-medium">{m.label}</div>
          <div className="text-[11px] text-secondary">
            {m.contributor ? "Contributor pricing · used to improve Meta products" : "Standard · not used for training"}
          </div>
        </button>
      ))}
    </Popover>
  );
}
```

Note: the Meta-catalog fetch above is unauthenticated; if Meta requires auth, move
this fetch into the main process (read `~/.config/muse/auth.json` locally, attach
`Authorization`) — do NOT ship the token to the renderer. Record which in the
commit message.

`PaymentBanner.tsx`:

```tsx
import { useEffect, useState } from "react";
import { useApp } from "../store";
import { Button } from "./ui/Button";

export function PaymentBanner() {
  const settings = useApp((s) => s.settings);
  const [gated, setGated] = useState<{ actionUrl: string } | null>(null);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    if (settings?.provider !== "meta") { setGated(null); return; }
    // Mirror the CLI's payment gate: auth.json carries require_payment/action_url
    // from the key mint. Read via a tiny main-process check (added to ipc.ts as
    // "settings:payment-gate"); until then this renders nothing.
    (window as any).muse.paymentGate?.().then((g: any) => setGated(g?.require_payment ? { actionUrl: g.action_url } : null));
  }, [settings?.provider]);
  if (!gated || dismissed) return null;
  return (
    <div className="shrink-0 px-4 py-2 bg-tonal-bg text-tonal-text flex items-center gap-3 text-[13px]">
      <span className="font-medium">Finish setting up pay-as-you-go to use Meta models.</span>
      <Button size="sm" onClick={() => (window as any).muse.openExternal?.(gated.actionUrl ?? "https://dev.meta.ai")}>
        Open billing
      </Button>
      <button className="ml-auto text-[13px] underline" onClick={() => setDismissed(true)}>Dismiss</button>
    </div>
  );
}
```

Add the matching main-process handler in `ipc.ts` (and preload surface):

```ts
// ipc.ts, inside registerIpc():
ipcMain.handle("settings:payment-gate", async () => {
  const { readFile } = await import("node:fs/promises");
  const { homedir } = await import("node:os");
  const { join } = await import("node:path");
  try {
    const j = JSON.parse(await readFile(join(homedir(), ".config", "muse", "auth.json"), "utf8"));
    const meta = j?.providers?.meta ?? {};
    return { require_payment: !!meta.require_payment, action_url: meta.action_url ?? "https://dev.meta.ai" };
  } catch {
    return { require_payment: false };
  }
});
// preload.ts additions:
//   paymentGate: () => ipcRenderer.invoke("settings:payment-gate"),
//   openExternal: (url: string) => ipcRenderer.invoke("shell:open-external", url),
// ipc.ts: ipcMain.handle("shell:open-external", (_e, url: string) => shell.openExternal(url));
```

`UpdateNag.tsx`:

```tsx
import { useEffect, useState } from "react";
import type { ChannelInfo } from "@muse/protocol";
import { api } from "../api";
import { Button } from "./ui/Button";

export function UpdateNag() {
  const [info, setInfo] = useState<ChannelInfo | null>(null);
  useEffect(() => {
    api.channelStatus().then(setInfo).catch(() => {});
    const t = setInterval(() => api.channelStatus().then(setInfo).catch(() => {}), 3_600_000);
    return () => clearInterval(t);
  }, []);
  if (!info?.updateAvailable) return null;
  const must = info.urgency === "must_download";
  return (
    <div className={`shrink-0 px-4 py-2 flex items-center gap-3 text-[13px]
      ${must ? "bg-[#FEE4E6] text-[#D31130]" : "bg-fill text-secondary"}`}>
      <span>
        Muse Code CLI {info.version} available (installed {info.installedVersion}).
        {info.notificationText ? ` ${info.notificationText}` : ""}
      </span>
      <Button size="sm" variant={must ? "primary" : "secondary"} onClick={() => void api.checkCliUpdate().then(setInfo)}>
        Update now
      </Button>
    </div>
  );
}
```

- [ ] **Step 5: Run tests + typecheck + dev sanity**

Run: `npx vitest run apps/desktop/tests/channel-service.test.ts && npx tsc -p apps/desktop --noEmit && npm run dev`
Expected: PASS; nag appears only if the channel version differs from installed.

- [ ] **Step 6: Commit**

```bash
git add apps/desktop
git commit -m "feat: model picker, tier badge, payment banner, CLI update channel"
```

---

### Task 13: Settings dialog (provider, OpenRouter key, MCP editor, about)

**Files:**
- Create: `apps/desktop/src/renderer/src/components/SettingsDialog.tsx` (replace stub)
- Create: `apps/desktop/src/main/settings-writer.ts`
- Test: `apps/desktop/tests/settings-writer.test.ts`

**Interfaces:**
- Produces:
  - `readMuseSettings(dir: string): Record<string, unknown>`
  - `writeMcpServers(dir: string, servers: McpServer[]): void` — preserves `schema_version: 1` and all unrelated keys; atomic; waits on `.settings.json.lock` (max 5s, then throws `SettingsLockedError`)
  - `interface McpServer { name: string; command: string; args?: string[] }` (shape verified against the CLI's MCP config strings; adjust to whatever `settings.json` actually uses if the binary expects a different key — check with `strings ~/.local/bin/muse-bin-* | grep -i mcp` first)

- [ ] **Step 1: Probe the real MCP config shape**

```bash
strings ~/.local/bin/muse-bin-* | grep -i -A2 -B2 'mcp' | grep -i -E 'settings|server|command|url' | head -30
```

Record the actual settings key (likely `mcp_servers` or `mcp.servers`) in the test
fixture below. Do not guess.

- [ ] **Step 2: Write the failing test**

`apps/desktop/tests/settings-writer.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeMcpServers, readMuseSettings, SettingsLockedError } from "../src/main/settings-writer.js";

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), "muse-cfg-"));
  writeFileSync(join(dir, "settings.json"), JSON.stringify({
    schema_version: 1, reasoning_effort: "xhigh", tui: { foreign_context_notice_shown: true },
  }));
  return dir;
}

describe("writeMcpServers", () => {
  it("adds servers while preserving schema_version and unrelated keys", () => {
    const dir = fixture();
    writeMcpServers(dir, [{ name: "fs", command: "npx", args: ["-y", "@modelcontextprotocol/server-filesystem"] }]);
    const j = JSON.parse(readFileSync(join(dir, "settings.json"), "utf8"));
    expect(j.schema_version).toBe(1);
    expect(j.reasoning_effort).toBe("xhigh");
    expect(j.tui.foreign_context_notice_shown).toBe(true);
    const servers = j.mcp_servers ?? j.mcp?.servers; // settle on the probed key
    expect(servers).toHaveLength(1);
    expect((servers[0].name ?? servers[0][0])).toBeTruthy();
  });
  it("refuses to write through a held lock", () => {
    const dir = fixture();
    writeFileSync(join(dir, ".settings.json.lock"), "1234");
    expect(() => writeMcpServers(dir, [], { lockWaitMs: 50 })).toThrow(SettingsLockedError);
  });
  it("rejects blank server names (mirrors CLI validation)", () => {
    const dir = fixture();
    expect(() => writeMcpServers(dir, [{ name: " ", command: "x" }])).toThrow(/name/);
  });
  it("readMuseSettings round-trips", () => {
    const dir = fixture();
    expect(readMuseSettings(dir).schema_version).toBe(1);
  });
});
```

- [ ] **Step 3: Run to verify failure**

Run: `npx vitest run apps/desktop/tests/settings-writer.test.ts`
Expected: FAIL.

- [ ] **Step 4: Implement settings-writer.ts**

```ts
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface McpServer { name: string; command: string; args?: string[] }
export class SettingsLockedError extends Error {
  constructor() { super("Muse settings are locked by a running muse process"); }
}

const FILE = "settings.json";
const LOCK = ".settings.json.lock";
// The exact key, probed in Step 1 of this task. Change ONLY this constant if the
// CLI uses a different location.
const MCP_KEY = "mcp_servers";

export function readMuseSettings(dir: string): Record<string, any> {
  return JSON.parse(readFileSync(join(dir, FILE), "utf8"));
}

export function writeMcpServers(dir: string, servers: McpServer[], opts: { lockWaitMs?: number } = {}): void {
  for (const s of servers) {
    if (!s.name?.trim()) throw new Error("server name must not be blank");
    if (!s.command?.trim()) throw new Error("server command must not be blank");
  }
  const lockPath = join(dir, LOCK);
  const deadline = Date.now() + (opts.lockWaitMs ?? 5000);
  while (existsSync(lockPath)) {
    if (Date.now() > deadline) throw new SettingsLockedError();
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  }
  const current = existsSync(join(dir, FILE)) ? readMuseSettings(dir) : { schema_version: 1 };
  const next = {
    ...current,
    schema_version: 1,
    [MCP_KEY]: servers.map((s) => ({ name: s.name.trim(), command: s.command.trim(), ...(s.args?.length ? { args: s.args } : {}) })),
  };
  const tmp = join(dir, `.settings.json.${process.pid}.tmp`);
  writeFileSync(tmp, JSON.stringify(next, null, 2));
  renameSync(tmp, join(dir, FILE));
}
```

Wire two IPC handlers in `ipc.ts` (+ preload entries `mcpList`, `mcpSave`):

```ts
import { readMuseSettings, writeMcpServers } from "./settings-writer.js";
import { homedir } from "node:os";
import { join } from "node:path";

const museConfigDir = () => join(homedir(), ".config", "muse");
ipcMain.handle("mcp:list", () => {
  try { return readMuseSettings(museConfigDir()).mcp_servers ?? []; } catch { return []; }
});
ipcMain.handle("mcp:save", (_e, servers) => writeMcpServers(museConfigDir(), servers));
```

- [ ] **Step 5: SettingsDialog.tsx**

```tsx
import { useEffect, useState } from "react";
import { Dialog } from "./ui/Dialog";
import { Button } from "./ui/Button";
import { useApp } from "../store";
import type { AppSettings, ProviderMode } from "@muse/protocol";

interface McpServer { name: string; command: string; args?: string[] }

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useApp((s) => s.settings);
  const saveSettings = useApp((s) => s.saveSettings);
  const [draft, setDraft] = useState<AppSettings | null>(null);
  const [servers, setServers] = useState<McpServer[]>([]);
  const [mcpError, setMcpError] = useState<string | null>(null);

  useEffect(() => { if (open && settings) setDraft({ ...settings }); }, [open, settings]);
  useEffect(() => {
    if (open) (window as any).muse.mcpList?.().then((s: McpServer[]) => setServers(s ?? []));
  }, [open]);

  if (!draft) return null;

  function setProvider(provider: ProviderMode): void {
    setDraft((d) => d && { ...d, provider });
  }
  async function save(): Promise<void> {
    await saveSettings(draft!);
    try {
      await (window as any).muse.mcpSave?.(servers);
      setMcpError(null);
      onClose();
    } catch (e: any) {
      setMcpError(e.message);
    }
  }

  return (
    <Dialog open={open} onClose={onClose}>
      <h2 className="text-[17px] font-semibold mb-4">Settings</h2>

      <section className="space-y-2 mb-6">
        <h3 className="text-[13px] font-semibold text-secondary">Provider</h3>
        <div className="flex gap-2">
          {(["meta", "openrouter", "echo"] as const).map((p) => (
            <button key={p} onClick={() => setProvider(p)}
              className={`rounded-full px-4 h-9 text-[13px] font-medium press transition-colors duration-100
                ${draft!.provider === p ? "bg-[#111112] text-[#F2F4F6] dark:bg-[#F2F4F6] dark:text-[#111112]" : "bg-fill text-secondary"}`}>
              {p === "meta" ? "Meta (pay-as-you-go)" : p === "openrouter" ? "OpenRouter (free test)" : "Echo (offline)"}
            </button>
          ))}
        </div>
        {draft!.provider === "openrouter" && (
          <input
            type="password"
            placeholder="OpenRouter API key (sk-or-…)"
            defaultValue={draft!.openrouterKey ?? ""}
            onChange={(e) => setDraft((d) => d && { ...d, openrouterKey: e.target.value })}
            className="w-full rounded-card bg-fill px-3 h-10 text-[13px] outline-none mono"
          />
        )}
        {draft!.provider === "meta" && (
          <p className="text-[13px] text-secondary">
            Uses your Meta login from the Muse CLI. Pay-as-you-go is managed at dev.meta.ai.
          </p>
        )}
      </section>

      <section className="space-y-2 mb-6">
        <h3 className="text-[13px] font-semibold text-secondary">MCP servers</h3>
        {servers.map((s, i) => (
          <div key={i} className="flex gap-2">
            <input value={s.name} placeholder="name"
              onChange={(e) => setServers(servers.map((x, j) => j === i ? { ...x, name: e.target.value } : x))}
              className="w-32 rounded-[12px] bg-fill px-3 h-9 text-[13px] outline-none" />
            <input value={s.command} placeholder="command (e.g. npx -y server-pkg)"
              onChange={(e) => setServers(servers.map((x, j) => j === i ? { ...x, command: e.target.value } : x))}
              className="flex-1 rounded-[12px] bg-fill px-3 h-9 text-[13px] outline-none mono" />
            <Button size="sm" variant="ghost" onClick={() => setServers(servers.filter((_, j) => j !== i))}>Remove</Button>
          </div>
        ))}
        <Button size="sm" variant="secondary" onClick={() => setServers([...servers, { name: "", command: "" }])}>
          Add server
        </Button>
        {mcpError && <p className="text-[13px] text-destructive">{mcpError}</p>}
        <p className="text-[11px] text-secondary">Written to ~/.config/muse/settings.json. Applies to new turns.</p>
      </section>

      <section className="space-y-1 mb-6">
        <h3 className="text-[13px] font-semibold text-secondary">About</h3>
        <p className="text-[13px] text-secondary">Muse Code App 0.1.0 · updates via GitHub Releases</p>
        <Button size="sm" variant="secondary" onClick={() => (window as any).muse.appUpdateCheck()}>Check for app updates</Button>
      </section>

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={() => void save()}>Save</Button>
      </div>
    </Dialog>
  );
}
```

- [ ] **Step 6: Run tests + typecheck**

Run: `npx vitest run apps/desktop/tests/settings-writer.test.ts && npx tsc -p apps/desktop --noEmit`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add apps/desktop
git commit -m "feat: settings dialog with provider modes, OpenRouter key, MCP editor"
```

---

### Task 14: Voice input

**Files:**
- Create: `apps/desktop/src/main/voice/asr-client.ts`, `apps/desktop/src/main/voice/macos-speech.ts`, `apps/desktop/src/main/voice/macos-speech.swift`
- Modify: `apps/desktop/src/renderer/src/components/Composer.tsx` (mic button state), `ChatView.tsx` (wire transcripts into composer)

**Interfaces:**
- Produces:
  - `voiceStart(onTranscript: (t: { text: string; final: boolean }) => void): Promise<void>`
  - `voiceStop(): Promise<void>`
  - Strategy order: (1) shortwave duplex ASR if the spike below works, (2) macOS SFSpeechRecognizer helper, (3) disabled mic with tooltip.

- [ ] **Step 1: Shortwave spike (30 minutes max)**

```bash
strings ~/.local/bin/muse-bin-* | grep -i -E 'shortwave|asr|voyager|pcm|wav|sample' | head -40
```

Then attempt a minimal websocket client (`ws` package) against
`wss://shortwave.facebook.com/voyager/v1/asr/duplex` with the Meta credential as a
Bearer/`Sec-WebSocket-Protocol` header and 16 kHz mono PCM frames. Record in
`docs/spikes/03-voice.md`: handshake requirements, auth mechanism, frame format,
whether non-TUI clients are rejected. **If not conclusive within the time box,
ship strategy (2) and file shortwave as follow-up.**

- [ ] **Step 2: macOS fallback helper**

`apps/desktop/src/main/voice/macos-speech.swift`:

```swift
// Compile: swiftc -o macos-speech macos-speech.swift
// Protocol: prints one JSON line per transcript to stdout: {"text":"...","final":bool}
import Foundation
import Speech

SFSpeechRecognizer.requestAuthorization { status in
    guard status == .authorized else {
        print("{\"error\":\"speech not authorized\"}")
        exit(1)
    }
}

let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US"))!
let engine = AVAudioEngine()
let request = SFSpeechAudioBufferRecognitionRequest()
request.shouldReportPartialResults = true

let task = recognizer.recognitionTask(with: request) { result, error in
    if let r = result {
        let obj: [String: Any] = ["text": r.bestTranscription.formattedString, "final": r.isFinal]
        if let data = try? JSONSerialization.data(withJSONObject: obj),
           let line = String(data: data, encoding: .utf8) {
            print(line)
            fflush(stdout)
        }
        if r.isFinal { exit(0) }
    }
    if error != nil { exit(1) }
}

let input = engine.inputNode
input.installTap(onBus: 0, bufferSize: 1024, format: input.outputFormat(forBus: 0)) { buffer, _ in
    request.append(buffer)
}
try engine.start()
RunLoop.main.run()
_ = task
```

`apps/desktop/src/main/voice/macos-speech.ts`:

```ts
import { spawn, type ChildProcess } from "node:child_process";
import { join } from "node:path";
import { createInterface } from "node:readline";

let child: ChildProcess | null = null;

export async function macSpeechStart(onTranscript: (t: { text: string; final: boolean }) => void): Promise<void> {
  const bin = join(__dirname, "macos-speech"); // compiled at build time (electron-builder extraResources)
  child = spawn(bin);
  const rl = createInterface({ input: child.stdout! });
  rl.on("line", (line) => {
    try {
      const j = JSON.parse(line);
      if (j.text) onTranscript({ text: j.text, final: !!j.final });
    } catch { /* ignore */ }
  });
  child.on("exit", () => { child = null; });
}

export async function macSpeechStop(): Promise<void> {
  child?.kill("SIGTERM");
  child = null;
}
```

`apps/desktop/src/main/voice/asr-client.ts`:

```ts
import { macSpeechStart, macSpeechStop } from "./macos-speech.js";

type TranscriptCb = (t: { text: string; final: boolean }) => void;

// Strategy: shortwave (Meta's duplex ASR) if the spike proved it usable,
// otherwise macOS Speech. See docs/spikes/03-voice.md.
const SHORTWAVE_USABLE = false; // flip per spike findings

export async function voiceStart(cb: TranscriptCb): Promise<void> {
  if (SHORTWAVE_USABLE) {
    // shortwave client from the spike goes here
  }
  return macSpeechStart(cb);
}

export async function voiceStop(): Promise<void> {
  if (SHORTWAVE_USABLE) return;
  return macSpeechStop();
}
```

- [ ] **Step 3: Renderer wiring**

In `ChatView.tsx`, replace the `onMic` no-op:

```tsx
import { api } from "../api";
// inside ChatView:
const [listening, setListening] = useState(false);
useEffect(() => api.onVoiceTranscript(({ text, final }) => {
  setComposerText(text); // lift composer text state up into ChatView
  if (final) setListening(false);
}), []);
async function toggleMic(): Promise<void> {
  if (listening) { await api.voiceStop(); setListening(false); }
  else { await api.voiceStart(); setListening(true); }
}
```

Lift the composer text state into `ChatView` (pass `value`/`onChange` down to
`Composer`), and make the mic button show an active state (Meta gradient ring
around it while `listening`).

- [ ] **Step 4: Manual verification**

Run: `npm run dev` → click mic → speak → transcript lands in composer.
(This task is manual-verification only: speech permissions + real mic.)

- [ ] **Step 5: Commit**

```bash
git add apps/desktop/src/main/voice apps/desktop/src/renderer docs/spikes/03-voice.md
git commit -m "feat: voice input (macOS Speech; shortwave pending spike)"
```

---

### Task 15: App updater + packaging

**Files:**
- Create: `apps/desktop/src/main/updater.ts` (replace stub), `apps/desktop/electron-builder.yml`
- Modify: `apps/desktop/package.json` (build scripts, productName)

**Interfaces:**
- Produces: `checkAppUpdate(): Promise<{ status: string }>`; `npm run dist` producing signed-less `arm64` + `x64` dmgs/zips with publish config pointing at the user's GitHub repo.

**Prerequisite:** user provides the GitHub repo (`owner/repo`) for releases. Until
then, set `publish` to the placeholder and expect update checks to no-op.

- [ ] **Step 1: updater.ts**

```ts
import { autoUpdater } from "electron-updater";
import { app } from "electron";

export async function checkAppUpdate(): Promise<{ status: string }> {
  if (!app.isPackaged) return { status: "dev-mode" };
  try {
    const r = await autoUpdater.checkForUpdates();
    if (r?.updateInfo && r.updateInfo.version !== app.getVersion()) {
      autoUpdater.on("update-downloaded", () => autoUpdater.quitAndInstall());
      await autoUpdater.downloadUpdate();
      return { status: `downloading ${r.updateInfo.version}` };
    }
    return { status: "up-to-date" };
  } catch (e: any) {
    return { status: `error: ${e.message}` };
  }
}
```

- [ ] **Step 2: electron-builder.yml**

```yaml
appId: ai.meta.musecode
productName: Muse Code
directories:
  output: dist
files:
  - out/**
mac:
  category: public.app-category.developer-tools
  target:
    - target: zip
      arch: [arm64, x64]
  identity: null # unsigned v1: users right-click → Open
publish:
  provider: github
  owner: OWNER   # <-- user's GitHub user/org
  repo: REPO     # <-- user's repo
```

`apps/desktop/package.json` additions:

```json
{
  "scripts": {
    "dev": "electron-vite dev",
    "build": "electron-vite build",
    "dist": "electron-vite build && electron-builder --mac"
  }
}
```

- [ ] **Step 3: Build**

Run: `npm run dist -w apps/desktop`
Expected: `apps/desktop/dist/Muse Code-0.1.0-arm64-mac.zip` and `…-x64-mac.zip`.
Launch the arm64 one (right-click → Open), send an echo-provider prompt.

- [ ] **Step 4: Commit**

```bash
git add apps/desktop/electron-builder.yml apps/desktop/package.json apps/desktop/src/main/updater.ts
git commit -m "feat: electron-builder packaging + electron-updater"
```

---

### Task 16: End-to-end smoke + release checklist

**Files:**
- Create: `scripts/e2e-smoke.sh`, `docs/release-checklist.md`

- [ ] **Step 1: e2e-smoke.sh**

```bash
#!/usr/bin/env bash
# Full-stack smoke: protocol tests, adapter tests, runner integration, build.
set -euo pipefail
cd "$(dirname "$0")/.."
npx vitest run
npm run build -w apps/desktop
echo "SMOKE OK — now run the manual checklist in docs/release-checklist.md"
```

- [ ] **Step 2: release-checklist.md**

```markdown
# Release checklist (manual, against the real Meta backend)
- [ ] `muse login` state picked up (no re-auth) on Meta mode
- [ ] Meta turn streams text + task cards; session appears in CLI store (`muse export --last`)
- [ ] Multi-turn: two prompts in one thread share a session id
- [ ] Model picker shows live catalog; contributor model labeled with data-use copy
- [ ] Payment banner appears iff mint reports require_payment; Open billing opens dev.meta.ai
- [ ] OpenRouter mode: key in Settings, turn completes against a :free model
- [ ] Voice: transcript lands in composer (macOS Speech)
- [ ] MCP editor: add server, verify ~/.config/muse/settings.json, new turn uses it
- [ ] Update nag: channel version ≠ installed shows banner; Update now succeeds
- [ ] App update: packaged build reports up-to-date / downloads from GitHub Releases
- [ ] Reduced motion: macOS Reduce Motion on → ring stops, transitions ≤ 80ms
- [ ] Light mode: macOS appearance light → all surfaces readable
```

- [ ] **Step 3: Run + fix**

Run: `scripts/e2e-smoke.sh`, then work through the manual checklist. File failures
as fix commits (`fix:`) until the checklist passes.

- [ ] **Step 4: Commit + tag**

```bash
git add scripts/e2e-smoke.sh docs/release-checklist.md
git commit -m "test: e2e smoke + release checklist"
git tag v0.1.0
```

---

## Blocked on user input

- **OpenRouter API key** — needed for Task 2 Step 3 and Task 6 Step 5 (live OpenRouter checks).
- **GitHub repo (owner/repo)** — needed for Task 15 publish config and real update checks.
