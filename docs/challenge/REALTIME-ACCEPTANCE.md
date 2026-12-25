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

## Phase 8.18 M7 Workspace Validation & Browser QA Status

### Automated Workspace Validation (Real PostgreSQL + Real Redis)

Full workspace check passed with `TEST_DATABASE_URL` pointing to `krikbuzz-pg-test` (`127.0.0.1:54329`) and Redis (`127.0.0.1:6379`):

- `pnpm typecheck` (`shared`, `database`, `api`, `web`): **PASS**
- `pnpm lint` (`--max-warnings=0` across all 4 packages): **PASS**
- `pnpm test` (**30 test files, 104 tests passed**):
  - `packages/database`: 1 file, **6/6 PASS**
  - `packages/shared`: 1 file, **8/8 PASS**
  - `apps/api`: 18 files, **68/68 PASS** (includes real PostgreSQL + Redis Pub/Sub, two-instance `RedisAiQuotaStore`, 50-client WebSocket load test, and two-account Fan Zone persistence)
  - `apps/web`: 10 files, **22/22 PASS**
- `pnpm build`: **PASS** (production builds for all 4 packages, including Next.js 16 production build)

### Browser & Responsive QA (Blocked — Not Verified)

- **Playwright:** No Playwright config or test suite exists in the repository.
- **Chrome DevTools browser subagent:** Blocked — `list_pages` returned `Could not connect to Chrome... Could not find DevToolsActivePort for chrome at /home/chjaswanthkumar/.config/google-chrome/DevToolsActivePort`.
- **Unverified in-browser:** Multi-viewport visual checks (`360×800`, `390×844`, `768×1024`, `1024×768`, `1440×900`), dark/light theme visual screenshots, interactive tab/filter click-throughs, keyboard focus traversal, and console/hydration inspection across `/`, `/matches`, `/matches/[id]`, `/profile`, `/login`, `/signup`, and `/admin`.
- **API & Web dev servers:** Both started cleanly during Phase 8.18 (live demo simulator persisted and broadcast balls over Redis Pub/Sub; Next.js 16.5.3 Turbopack ready in `399ms`) and were stopped after the browser connection blocker.

## Remaining Work

- Connect Chrome with remote debugging enabled (`chrome://inspect/#remote-debugging`) or add Playwright to run the 5-viewport responsive, accessibility, and screenshot acceptance pass across all 7 routes.
- Verify the remaining interactive M5/M7 checks in real browsers (5 msgs/10s rate-limit UI feedback, reaction expiry visual timing, and desktop/mobile chat layout).
