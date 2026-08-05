# Muse Code App — Design Spec (v1, macOS)

Date: 2026-08-05
Status: Approved by user (2026-08-05), pending spec review
Approach: Electron + React wrapper around the locally installed Muse Code CLI ("Approach A")

## 1. Purpose

The official-style desktop companion app for Meta's Muse Code CLI (released 2026-08-05).
Like T3Code/Codex desktop, but for `muse`, in Meta's AI design language, working
out-of-the-box against Meta's real backend (device auth, pay-as-you-go, contributor
tier), with an OpenRouter free model as a swappable test backend for users without
Muse API billing.

Principle: **whatever the Muse Code CLI supports is what the app has.** The app never
re-implements agent behavior; it drives the CLI and renders its event stream.

## 2. Scope

In scope (v1, macOS only):

- Chat/session UI driving `muse exec --json` headless turns
- Session history from the CLI's own store (`muse export`, session index)
- Meta provider mode: device login, key mint state, payment-gate banner, live model
  catalog incl. `muse-spark-1.2` and `muse-spark-1.2-contributor` (when served)
- OpenRouter provider mode via a local Responses-API adapter (test backend)
- Echo provider mode for offline development
- Voice input into the composer (Meta shortwave ASR, macOS Speech as fallback)
- MCP server configuration UI (edits the CLI's settings file)
- App auto-update via electron-updater + GitHub Releases; CLI update status surfaced
  from the public release channel
- Meta AI design system (tokens, gradient, motion, typography), light + dark

Out of scope (v1): Windows/Linux, remote access, self-hosted billing (does not exist
for Muse — billing is entirely Meta-side at dev.meta.ai), app signing/notarization,
voice *output*/full duplex conversation, mobile.

## 3. Architecture

Three layers in one npm-workspaces repo:

- `apps/desktop/main` — Electron main process (TypeScript):
  - Window lifecycle, single-instance, macOS chrome (hiddenInset title bar)
  - **SessionRunner**: spawns/supervises `muse exec` child processes, parses stdout
    JSONL, forwards normalized events to the renderer over IPC
  - **OpenRouterAdapter**: local HTTP server on `127.0.0.1:<ephemeral port>`
  - **ConfigStore**: reads `~/.config/muse/*` and `~/.local/share/muse/*` (read-only
    except the settings-writes the MCP UI performs)
  - **UpdateService**: electron-updater (app) + channel polling (CLI)
  - **VoiceService**: mic capture + ASR websocket
- `apps/desktop/renderer` — React 19 + Vite + Tailwind UI
- `packages/protocol` — shared TS types for the CLI JSONL event envelope and the
  app's internal IPC events; single source of truth
- `packages/ui` — Meta design-system component kit (buttons, cards, composer,
  sidebar, menus, badges, dialogs) used by the renderer

Key data flow (one turn):

```
renderer → IPC → SessionRunner spawns
  muse exec --json --session-id <uuid> --workspace <path> "<prompt>"
    ↳ (OpenRouter mode adds --base-url http://127.0.0.1:<port> and META_API_KEY env)
stdout JSONL lines → parser (packages/protocol) → IPC → renderer stream UI
process exit → terminal event → session stored by the CLI itself
```

### 3.1 Driving the CLI (verified against installed 0.1.0-R708.1)

- One turn = one spawned `muse exec --json` process. Multi-turn continuity via
  `--session-id <UUID>` (flag exists in `muse exec --help`; resume semantics are
  validated in the first implementation task — fallback: fresh session per thread
  with an explicit note in UI).
- JSONL envelope (every line): `schema_version, id, stream{kind,id}, sequence,
  recorded_at, record_type, durability, causation_id, payload_type,
  payload_schema_version, payload`. Observed `payload_type`s:
  `runtime.command.accepted`, `session.run.linked`, `turn.input.user`,
  `run.lifecycle.started`, `task.stream.linked`, `task.lifecycle.{proposed,accepted,
  scheduled,side_effect_intent,started,completed,failed}`, `run.output.delta`
  (assistant text stream), `run.terminal.{completed,failed}`.
- Session history: read the CLI's session index
  (`~/.local/share/muse/` SQLite, table `sessions`) read-only for the sidebar;
  render a session via `muse export --session <id>` (emits one JSON doc).
- Safety: default sessions run with the CLI's own defaults (sandbox + approval on,
  `--user-input-auto-resolve` where applicable). A per-thread "trusted mode" toggle
  maps to the CLI's trust/approval flags. Exact flag mapping validated against live
  behavior during implementation.
- The app never sets `MUSE_NO_AUTO_UPDATE` (the launcher's hourly self-update keeps
  working) and locates the CLI via `PATH` → `~/.local/bin/muse` fallback.

## 4. Provider modes

One setting, three modes:

### 4.1 Meta (default; real billing, fully Meta-side)

- Login: in-app surface for `muse login` device flow (show `user_code` +
  `verification_uri`, poll until done). If `~/.config/muse/auth.json` already holds a
  valid Meta credential, the app just uses it.
- Model catalog: from the CLI/Meta `/muse-code/models` at runtime — nothing
  hardcoded. Picker groups **Contributor** (`muse-spark-1.2-contributor` — cheaper,
  "used to improve our products") vs **Standard** (`muse-spark-1.2` — not used for
  training), with pricing fetched live (cached fallback; launch-day reference:
  contributor $0.10/$0.002/$0.20, standard $1.25/$0.15/$4.25 per Mtok
  in/cached/out).
- Payment gate: mirror the CLI's native flow — when the mint state reports
  `require_payment`, show a banner with the `action_url` (dev.meta.ai onboarding) and
  re-poll bounded, exactly like the TUI's payment banner. There is **no
  credits/balance/quota API**; the app surfaces state, never a ledger.
- Tier badge in the header reflects the active model/tier + gate state.

### 4.2 OpenRouter (test backend; user has no Muse billing)

- `OpenRouterAdapter`: local HTTP server implementing the two endpoints the CLI
  needs:
  - `POST /v1/responses` — translate OpenAI Responses-API requests (model, input,
    tools, reasoning, SSE stream) → OpenRouter `chat/completions`; translate the
    response stream back to Responses-API SSE events (`response.output_text.delta`
    etc.). This is the project's main technical risk and is validated first.
  - `GET /muse-code/models` — serve a catalog exposing the configured free models
    (default `cohere/north-mini-code:free`, agentic-coding-focused; alternatives:
    `poolside/laguna-s-2.1:free`, `nvidia/nemotron-3-ultra-550b-a55b:free`,
    `google/gemma-4-31b-it:free`).
- CLI launched with `--base-url http://127.0.0.1:<port>` and `META_API_KEY=<key>`
  via environment (never CLI args, never shell history). The OpenRouter key is
  entered in Settings and stored in Electron safeStorage.
- Any other endpoint the CLI calls in this mode (config, telemetry) either no-ops or
  is disabled via env (`OTEL_EXPORTER_OTLP_ENDPOINT` unset); gaps discovered during
  validation are added to the adapter.

### 4.3 Echo

`--provider echo` for offline UI development and e2e tests.

## 5. Voice

- Mic capture in the renderer (getUserMedia, 16 kHz PCM), streamed by the main
  process to Meta's duplex ASR endpoint `wss://shortwave.facebook.com/voyager/v1/asr/
  duplex` using the account credential — the same transport the CLI's TUI voice uses.
  Transcript lands in the composer (push-to-talk and toggle modes).
- **Risk**: the endpoint may be gated to the TUI client. Validated early; fallback is
  macOS-native speech recognition (SFSpeechRecognizer via a small Swift helper
  invoked from the main process) feeding the same composer path.
- Voice is input-only in v1 (no TTS/duplex conversation).

## 6. MCP configuration UI

- Settings → "MCP servers": list/add/edit/remove server entries in
  `~/.config/muse/settings.json`.
- Writes honor the CLI's file contract: `schema_version: 1` preserved, atomic write,
  respect the CLI's `.settings.json.lock` (wait/abort, never write through a held
  lock). Malformed-config error strings from the binary (`server name must not be
  blank`, `MalformedSettings`) drive form validation.
- Changes apply to newly spawned turns (no hot reload promised).

## 7. Updates & Meta sync

- **App**: electron-updater + GitHub Releases (unsigned/ad-hoc v1; users right-click
  → Open on first launch). Update status in Settings → About.
- **CLI**: the launcher self-updates hourly on its own; the app displays channel
  state from the public endpoint `https://api.meta.ai/muse-code/channels/muse-stable`
  (`version`, `urgency`, `notification_text`), refreshed at launch + hourly, with a
  prominent nag when `urgency: must_download`. A "Check now" button triggers
  `MUSE_SYNC_UPDATE=1 muse --version`.
- **Models/pricing**: fetched at startup and periodically; no hardcoded model lists.

## 8. Design system (Meta AI design language)

Source: Meta's own served token JSON/CSS on meta.com (436 tokens, verified
2026-08-05), designmd.co/d/meta, MDS motion guidelines. Implemented as a Tailwind
theme + `packages/ui` kit, light + dark from day one.

- **Color**: surfaces `#FFFFFF`/dark `#1F1F22` (filled `#F2F4F6`/`#28292C`); text
  `#111112`/`#F2F4F6`; secondary `#666A72`/`#9FA4AB`; Meta Blue `#0064E0` (primary
  buttons stay `#0064E0` in dark; links/switches brighten to `#4BA9FE`/`#0082FB`);
  dividers `#DFE2E5`/`#494D53`; destructive `#D31130`; success `#147B29`; hover
  overlay `rgba(0,0,0,.05)`/dark `rgba(255,255,255,.1)`; pressed
  `rgba(17,17,18,.15)`/dark `rgba(255,255,255,.2)`.
- **AI gradient** (official logo stops): `#FF97E3 → #D14FE1 → #0050E2 → #00DDF4 →
  #23F8CC`. Static: 135° linear (logo, accents). Animated "thinking": rotating
  conic + blurred glow copy, 2000ms linear loop; shimmer sweeps via 200%
  background-position.
- **Radius**: chips 8 · media-sm 12 · cards/inputs/toasts/tooltips 16 · buttons pill
  (16/18/22 by size 32/36/44px height) · dialogs 32.
- **Spacing/elevation**: 4px grid; card padding 16; list rows 52px min; side panel
  280px; shadows `0 4px 12px rgba(17,17,18,.12)` (elevated), `0 6px 16px
  rgba(17,17,18,.16)` (persistent).
- **Motion** (Meta's official curves/durations): responsive
  `cubic-bezier(.1,1,.36,1)`, organic `cubic-bezier(.6,0,.1,1)`, elastic
  `cubic-bezier(.17,.89,.32,1.27)`; hovers/presses 100ms (press scale .97), menus
  250ms with 4px translateY + fade, modals 280ms-in/200ms-out, sidebar 250ms
  (collapse 200ms), ambient loops 2000ms. Entrances < 350ms, exits shorter than
  entrances. `prefers-reduced-motion` → opacity-only < 80ms.
- **Typography**: `Optimistic AI VF` / `Optimistic VF` hotlinked from Meta's public
  CDN (`static.xx.fbcdn.net`, CORS `*`) in development; production bundles
  **Montserrat** (Meta's own declared fallback) unless redistribution rights are
  settled. Scale: display 48/600, headline 24/600 + 17/600, body 15/400, emphasized
  15/700, caption 13, tertiary 11/500. Mono: `SFMono-Regular, Menlo, Monaco,
  Consolas`; code blocks Monokai-ish on `#272822` (engineering.fb.com style) inside
  16px-radius cards.
- **Layout**: 280px sidebar (New chat → session list grouped Today / Previous 7
  days / older → Settings), centered chat column (~768px), full-pill composer (16px
  radius, `#F2F4F6` bg, "+" left, mic + circular blue send right), plain-text
  assistant messages (no bubbles), tool-call/task cards as 16px-radius expandable
  cards, suggestion chips on the empty state, gradient ring as the thinking
  indicator. Icons: Lucide at 1.5px stroke (closest public match to Meta's
  geometric outline set).

## 9. Error handling

- CLI spawn failure / crash mid-turn → inline error card with the stderr tail and a
  "retry turn" action; the session itself survives (CLI event log is durable).
- Adapter errors (OpenRouter down, rate-limited ~20 rpm / daily free cap) → typed
  error events rendered in the same stream, with the provider's `retry_after`
  surfaced.
- Payment gate (Meta mode) → persistent dismissible banner, not a modal.
- Offline → echo mode fully usable; Meta/OpenRouter modes show a connectivity state.
- Voice fallback chain: shortwave → macOS Speech → mic button disabled with tooltip.

## 10. Testing

- Unit: JSONL parser (fixtures recorded from the real CLI, echo + meta modes),
  Responses↔OpenRouter translator (request mapping, SSE event mapping, tool calls),
  settings writer (schema preservation, lock behavior).
- Integration: adapter against a mock OpenRouter server; ConfigStore against a
  fixture `~/.config/muse`.
- E2E smoke: full stack against `muse exec --provider echo` (no network), and a
  manual checklist run against the real Meta backend.
- The CLI itself is never mocked in e2e.

## 11. Distribution

GitHub Releases via electron-updater; `arm64` + `x86_64` macOS builds (the CLI
launcher handles both). Repo TBD by user at implementation time.

## 12. Verified facts this design relies on

- CLI: `muse exec --json` JSONL envelope + payload types; `--session-id`,
  `--base-url`, `--workspace`, `--user-input-auto-resolve` flags; `muse export`;
  session store layout; `settings.json` schema_version 1 + lock files.
- Meta backend: OIDC device flow (`auth.meta.com`, client_id `1031625952748946`);
  key mint (`muse-code/key` → `require_payment`/`action_url`); model catalog
  (`/muse-code/models`); public channel manifest (`/muse-code/channels/muse-stable`,
  shape verified live); pay-as-you-go at dev.meta.ai; contributor = model slug with
  data-sharing trade-off (per dev.meta.ai pricing screenshot, 2026-08-05).
- Provider protocol: OpenAI **Responses API** only (no chat/completions in the
  binary) — hence the adapter.
- Design tokens, gradient stops, motion curves/durations, font URLs: extracted from
  Meta's served assets, 2026-08-05.

## 13. Open risks (validated early, in this order)

1. Responses→OpenRouter translation fidelity (tool calls, streaming) against the
   real CLI — first implementation task.
2. `muse exec --session-id` multi-turn resume semantics.
3. Shortwave ASR usable outside the TUI.
4. Which extra endpoints the CLI calls under `--base-url` (catalog/config/telemetry)
   and how it behaves when they fail.
5. Optimistic font redistribution (mitigated: Montserrat fallback).
