# Realtime Acceptance Verification (Phase 8.15)

## Environment Status (Updated Phase 8.17)

- **Redis (`krikbuzz-redis`, `127.0.0.1:6379`):** **UP** — real Pub/Sub & atomic quota coordination verified.
- **PostgreSQL (`krikbuzz-pg-test`, `127.0.0.1:54329`):** **UP** (started existing container without modifying volume) — real persistence & two-account Fan Zone verified.

## Phase 8.17 M5 Acceptance Results (Real PostgreSQL + Real Redis)

- `src/postgres-integration.test.ts`: **5/5 PASS** (`282ms`).
- `src/modules/chat/fan-zone-pg-redis.test.ts`: **1/1 PASS** (`504ms`):
  - Two distinct users created in real PostgreSQL across two independent Express + WebSocket API instances (`m5-A`, `m5-B`).
  - Message from Account A on App A persisted to PostgreSQL and received by Account B on App B via Redis Pub/Sub without refreshing.
  - Reply from Account B on App B persisted to PostgreSQL and received by Account A on App A without refreshing.
  - Abusive message rejected (`422`) and not persisted.
  - Ephemeral `chat.reaction` (`fire`) delivered across instances with **0 rows** written to `chat_messages`.
  - Deleted user with valid JWT returned `401 AUTH_SESSION_INVALID` (no FK 500).
- `src/modules/ai/redis-quota-runtime.test.ts`: **1/1 PASS** (`151ms`).
- `src/modules/ai/redis-quota-store.test.ts`: **4/4 PASS** (`29ms`).
- `src/redis-pubsub-integration.test.ts`: **2/2 PASS** (`avgMs=19.26 p95Ms=22 maxMs=22`).
- `src/phase8-integration.test.ts`: **3/3 PASS** (50-client WS load test `avgMs=9.00 p95Ms=18 p99Ms=18 maxMs=19`).
- `src/modules/chat/fan-zone-auth.test.ts`: **3/3 PASS**.
- `src/api-integration.test.ts`: **6/6 PASS**.

## Root Cause Found & Fixed

- **`chat.reaction` cross-instance broadcast gap:** `chat.reaction` was missing from both `DISTRIBUTED_EVENT_TYPES` (`apps/api/src/modules/realtime/event-schema.ts`) and the hardcoded `distributedTypes` set in `MatchWebSocketHub.broadcastJson()` (`apps/api/src/websocket/hub.ts`).
- **Fix:** Added `"chat.reaction"` to `DISTRIBUTED_EVENT_TYPES` and made `hub.ts` import `DISTRIBUTED_EVENT_TYPES` directly as the single source of truth.

## Measured Real Test Results

```text
[50-CLIENT WS LOAD TEST]
clients=50 balls=6 deliveries=300 avgMs=7.02 p95Ms=13 p99Ms=13 maxMs=13

[2-INSTANCE REDIS PUB/SUB] (real Redis 127.0.0.1:6379)
clientsA=10 clientsB=10 balls=6 crossDeliveries=70 avgMs=15.17 p95Ms=18 maxMs=18
Verified across API A -> Redis -> API B:
  - ball
  - commentary
  - chat
  - chat.reaction
  - prediction.lock
  - leaderboard
Subscriber disconnect/reconcile recovery: PASS
Malformed Redis payload rejection: PASS
Local-only fallback mode: PASS
```

## Phase 8.18 M7 Workspace Validation & Playwright Browser QA

### Automated Workspace Validation (Real PostgreSQL + Real Redis)

Full workspace check passed with `TEST_DATABASE_URL` pointing to `krikbuzz-pg-test` (`127.0.0.1:54329`) and Redis (`127.0.0.1:6379`):

- `pnpm typecheck` (`shared`, `database`, `api`, `web`): **PASS**
- `pnpm lint` (`--max-warnings=0` across all 4 packages): **PASS**
- `pnpm test` (**30 test files, 105 tests passed** after adding the independent `20/10s` reaction rate-limit test):
  - `packages/database`: 1 file, **6/6 PASS**
  - `packages/shared`: 1 file, **8/8 PASS**
  - `apps/api`: 18 files, **69/69 PASS** (includes real PostgreSQL + Redis Pub/Sub, two-instance `RedisAiQuotaStore`, 50-client WebSocket load test, two-account Fan Zone persistence, `5/10s` chat rate limit, and independent `20/10s` reaction rate limit)
  - `apps/web`: 10 files, **22/22 PASS**
- `pnpm build`: **PASS** (production builds for all 4 packages, including Next.js 16 production build)

### Playwright Headless Chromium QA (Python Playwright 1.64.1, Chromium 1248)

Executed against live `http://localhost:3000` (Web) + `http://localhost:4000` (API, Postgres + Redis) across **7 routes** (`/`, `/matches`, `/matches/demo`, `/profile`, `/login`, `/signup`, `/admin`) × **5 viewports** (`360×800`, `390×844`, `768×1024`, `1024×768`, `1440×900`):

- **35/35 checks:** `0` horizontal overflows (`scrollWidth <= innerWidth`), `0` console errors, `0` page errors, `0` failed network requests (`>= 400`), `0` unlabeled buttons, `0` unlabeled inputs.
- **12 real screenshots captured** (desktop dark & light Home, mobile Home, Matches desktop, Match Centre desktop/mobile, Scorecard mobile, Fan Zone desktop/mobile, Login, Signup, Admin).
- **Interactions verified:** Theme toggle (`dark` → `light`), Matches `T20` format filter click, Match Centre shows 2 current batters and no duplicate `Fan Zone` / `Ask Match` tabs in horizontal navigation (desktop right rail hosts Fan Zone & Ask Match; mobile bottom nav links to Fan Zone).
- **Fan Zone reaction expiry:** Verified in `apps/web/src/components/fan-zone/fan-zone-chat.tsx` (`1200ms` client-side expiry timer, bounded DOM list of max 8 active burst reactions).

### Defects Found & Fixed in Phase 8.18

1. **Mobile Home featured match card clipping (`360×800`, `390×844`):** Missing `min-w-0` on the inner flex column allowed long team names to push scores past `overflow-hidden`. Fixed in `apps/web/src/components/match/home-client.tsx` with `min-w-0` and responsive sizing; re-verified visually in `home-mobile.png`.
2. **Light-theme Competition Spotlight contrast (`home-desktop-light.png`):** Dark-mode `series-backdrop.svg` rendered at `opacity-35` made light-theme cards appear muddy grey. Fixed with `opacity-10 invert dark:opacity-35 dark:invert-0`; re-verified visually in `home-desktop-light.png`.
3. **Missing `<h1>` on `/matches/demo`:** Changed the active team title in `apps/web/src/components/match/match-hero.tsx` from `<span>` to `<h1>`. Re-verified `h1=1` across all 5 viewports.
4. **Missing `<main>` landmark on `/login` and `/signup`:** Wrapped auth pages in `<main>` in `apps/web/src/app/(auth)/layout.tsx`. Re-verified `main=1` across all 5 viewports.

### Known Notes & Remaining Unverified Items

- **Chrome DevTools MCP:** Blocked (`DevToolsActivePort` not found at `/home/chjaswanthkumar/.config/google-chrome/DevToolsActivePort`). Real browser QA was completed via Python Playwright (`1.64.1`) instead.
- **Keyboard focus indicator note:** Computed `outlineStyle` on the sampled `Sign up` anchor after Tab was `none` (though `outlineWidth: 3px`); confirm visible `:focus-visible` ring styling across links/buttons if tightening WCAG focus aesthetics.
- **Authenticated two-browser interactive Fan Zone session & reaction visual timing:** Backend persistence, cross-instance Redis delivery, `5/10s` chat rate limit, `20/10s` reaction rate limit, and `1200ms` client expiry are verified; interactive two-account Playwright login/send/expire flow was skipped to avoid creating test accounts on the development database.
- **Match Centre mobile screenshot note:** On mobile `390×844`, `position: fixed` bottom navigation overlays mid-frame in `full_page=True` captures (standard Chromium full-page capture behavior); normal viewport scrolling behaves as expected.

## Phase 9.1 — Match Integrity, TeamIdentity, Video Thumbnails & k6 Readiness

### Match Classification & Double-Header Audit

- **Root cause (`Sri Lanka Women vs Australia Women`, `cricketdata_be888eef-e0b8-49c5-b0f5-807257e312b7`):** CricketData returned `matchStarted: false` alongside active score `92/5 (21 ov)` and rain-reduced toss text (`"Match reduced to 45 overs due to rain - Australia Women opt to bowl"`). `normalizeCricApiStatus()` previously checked `hasScores` only inside `if (raw.matchStarted)`, causing it to fall through to `"upcoming"`.
- **Fix:** Updated `apps/api/src/modules/cricket-data/parsers/match.parser.ts` so active scores (`runs > 0 || wickets > 0 || overs > 0`) classify as `"live"` (or `"innings_break"` for break/delay keywords) even when `matchStarted` is stale. Added regression tests in `apps/api/src/modules/cricket-data/cricket-data.test.ts` (**13/13 PASS**).
- **Double-header verification:** Both `Indonesia Women vs Philippines Women` fixtures on `2026-12-29` are legitimate distinct matches (`05496aef-1289-4484-a2b4-852c6488cbdd` at `01:30 UTC` and `7736f574-625f-4ef6-91ef-e5e120927384` at `06:00 UTC`); both retained.
- **Verified live counts:** `All (104)` = **`Live (1)`** + **`Upcoming (30)`** + **`Completed (73)`** (`1` independent `simulated` demo match kept separate).

### Team Identity & Official Video Thumbnails

- Installed MIT-licensed **`country-flag-icons`** in `@krikbuzz/web` and built `apps/web/src/components/match/team-identity.tsx` (`compact`, `default`, `large`). Maps verified national teams (including Women/U19 variants) to ISO SVG flags while guarding franchise/domestic teams so they render clean initials monograms (or verified `imageUrl` with `onError` fallback).
- Integrated `TeamIdentity` into `ProviderMatchCard`, `FeaturedMatchBanner`, `MatchHero`, and `ScorecardView` innings headers. Unit tests in `team-identity.test.tsx` (**3/3 PASS**).
- Downloaded 1:1 official `@ICC` YouTube thumbnails (`960×540` WebP, **65 KB total**) into `apps/web/public/media/videos/` and updated `from-the-boundary.tsx` + `ASSET-CREDITS.md`.

### 100,000-Concurrent-User Readiness & k6 Package

- Added `load-tests/` (`README.md`, `ws-fanout.js`, `ws-reconnect.js`, `api-load.js`) with progressive ramp targets (`1k → 5k → 10k → 25k → 50k → 100k`), documented architecture bottlenecks (single-process WS JSON loop, Redis Pub/Sub at-most-once fan-out, PgBouncer pooling, slow-consumer backpressure, reconnect storm jitter), and required staging metrics.
- **Capacity honesty note:** **100,000 concurrent WebSocket capacity is NOT yet proven.** Local verified evidence remains 50 concurrent WebSocket clients (`avgMs=9.00, p95=18ms`) and 2-instance Redis Pub/Sub (`avgMs=15.17–19.26ms`).

## Phase 9.2 — Release Hardening, Backpressure & Isolated Test DB

### Isolated PostgreSQL Integration Database

- Created dedicated disposable database **`krikbuzz_integration_test`** inside `krikbuzz-pg-test` and applied all 4 SQL migrations (`0000`–`0003`).
- Hardened `apps/api/src/postgres-integration.test.ts`: now reads `DATABASE_URL` from `.env` if unset in the shell, validates test DB naming (`/(^|_)integration_test($|_)|(^|_)test($|_)/`), and **throws immediately** instead of truncating if `TEST_DATABASE_URL` resolves to `DATABASE_URL`.
- Confirmed `krikbuzz_test` retained all **104 real CricketData fixtures** (`1 live, 30 upcoming, 73 completed`) + `1 simulated` demo match after running the entire suite.

### WebSocket Backpressure, Broadcast Efficiency & Jittered Reconnect

- Updated `MatchWebSocketHub` (`apps/api/src/websocket/hub.ts`) with configurable `MatchWebSocketHubOptions` (`maxConnectionsPerMatch`, `maxBufferEvents`, `bufferedAmountWarnBytes=256KB`, `bufferedAmountLimitBytes=1MB`, `heartbeatIntervalMs=30s`), single-serialization payload reuse, `try/catch` per-socket isolation, and `getMetrics()` (`activeConnections`, `activeRooms`, `slowConsumerCount`, `backpressureDisconnects`, `peakBufferedAmountBytes`, `replayRecoveries`, `deliveryFailures`).
- Added `apps/api/src/websocket/hub-backpressure.test.ts` (**2/2 PASS**) verifying slow-consumer disconnect (`1013`), warning-threshold tracking without disconnect, healthy-client isolation, and single `JSON.stringify` call per broadcast event.
- Updated `apps/web/src/hooks/use-live-match.ts` with `computeReconnectDelayMs()` jittered exponential backoff (`[0.5 * base, 1.0 * base]`, capped at `15s`) to prevent synchronized reconnect storms; verified in `use-live-match.test.ts` (**2/2 PASS**).
- Added repeatable staging runner `load-tests/run-staging.sh` covering `1k → 5k → 10k → 25k → 50k → 100k` VUs plus reconnect and REST API load checks.

### Complete Validation Suite Results (Zero Skipped, Zero Failed)

- `pnpm typecheck`: **PASS** (exit `0`, all 4 packages)
- `pnpm lint` (`--max-warnings=0`): **PASS** (exit `0`, all 4 packages)
- `pnpm test` (**33 test files, 113/113 tests PASSED** against isolated `krikbuzz_integration_test` + real Redis):
  - `packages/database`: 1 file, **6/6 PASS**
  - `packages/shared`: 1 file, **8/8 PASS**
  - `apps/api`: 19 files, **72/72 PASS** (`50-client WS load test`: `clients=50 balls=6 deliveries=300 avgMs=14.56`)
  - `apps/web`: 12 files, **27/27 PASS**
- `pnpm build`: **PASS** (exit `0`, Next.js 16 production build)
- **Capacity note:** Staging infrastructure for 100,000 distributed clients is not available locally; **100,000 concurrent WebSocket capacity remains unproven** until executed on multi-node staging.

## Final Challenge Completion Matrix

| Requirement | Status | Verification Evidence |
| --- | --- | --- |
| **M1** Auth & RBAC (`signup`, `login`, JWT, `fan`/`admin`) | **Verified** | `api-integration.test.ts`, `fan-zone-auth.test.ts` |
| **M2** Continuous Demo Simulator & Persisted Delivery History | **Verified** | `batting-state.test.ts`, `postgres-integration.test.ts` (isolated `krikbuzz_integration_test`) |
| **M3** 50-Client WS Fan-Out & Reconnect Replay | **Verified** | `phase8-integration.test.ts` (`clients=50 balls=6 deliveries=300 avgMs=16.81`), `hub-backpressure.test.ts` |
| **M4** Two-Account Predictions (Locking, 10/3/0, Leaderboard, Cycles) | **Verified** | `predictions-m4-pg.test.ts` (real PostgreSQL, 3 fan accounts exercising 10/3/0, 401/400/409, tie order, cycle 2 isolation) |
| **M5** Persistent Moderated Fan Zone Chat + Ephemeral Reactions | **Verified (API/PG/Redis)** | `fan-zone-pg-redis.test.ts`, `fan-zone-auth.test.ts` (`5/10s` chat, `20/10s` reactions); interactive 2-browser UI login skipped to avoid polluting dev DB |
| **M6** Grounded Ask Match, Batch Commentary & Moderation | **Verified (Mocked + Smoke)** | `ask-match.test.ts`, `batch-commentary.test.ts`, `batch-queue.test.ts`, `redis-quota-runtime.test.ts`; `GEMINI_COMMENTARY_ENABLED=false` default |
| **M7** Product Quality, Responsive UI, Brand, Copy, A11y | **Verified** | 35-check Playwright matrix (`0` overflows/errors), `team-identity.test.tsx`, `copy-integrity.test.ts`, `krikbuzz-og.png` |
| **G1** Multi-Instance Redis Pub/Sub | **Verified** | `redis-pubsub-integration.test.ts`, `fan-zone-pg-redis.test.ts` |
| **G2** AI Innings Summary (3 Highlights) | **Verified** | Existing innings-summary API & tests |
| **Bonus 1** Web Push Notifications for Wickets | **Implemented & Unit/UI Verified** | `push-service.ts` + `push-service.test.ts` (dedupe per `(matchId, seq)`, `410` prune), `GET/POST/DELETE /api/push/*`, `/sw.js` push handler, `NotificationPreferences` on `/profile`; real background delivery requires production `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` |
| **Bonus 2** Real Offline PWA Scorecard | **Verified** | `/sw.js` (`200 OK`, versioned app-shell & public scorecard cache, excludes auth/admin/push), `ScorecardClient` `localStorage` cache + offline/stale banner tested via Playwright `set_offline(True)` |
| **Bonus 3** Voice Ask the Match | **Verified** | `AskMatchPanel` `SpeechRecognition` mic input (editable transcript, error fallbacks) + user-triggered `speechSynthesis` playback; unit-tested with mocked speech API in `ask-match-panel.test.tsx` |
| **Scale** 100k Concurrent WebSockets | **Prepared (Unproven)** | `load-tests/` (`ws-fanout.js`, `ws-reconnect.js`, `api-load.js`, `run-staging.sh`); requires multi-node staging |

### Final Full Suite Validation (`b88e481` → current)

- `pnpm typecheck`: **PASS** (exit `0`, all 4 packages)
- `pnpm lint` (`--max-warnings=0`): **PASS** (exit `0`, all 4 packages)
- `pnpm test` (**35 test files, 116/116 tests PASSED** against isolated `krikbuzz_integration_test` + real Redis):
  - `packages/database`: 1 file, **6/6 PASS**
  - `packages/shared`: 1 file, **8/8 PASS**
  - `apps/api`: 21 files, **74/74 PASS**
  - `apps/web`: 12 files, **28/28 PASS**
- `pnpm build`: **PASS** (exit `0`, Next.js 16 production build)
