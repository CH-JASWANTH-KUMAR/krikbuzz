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

## Remaining Work

- PostgreSQL was not running on `127.0.0.1:54329` in this session; re-run `postgres-integration.test.ts` and full two-browser Fan Zone acceptance once Docker/PostgreSQL is started.
- `AiQuotaManager` is currently process-local; moving quota counters/cooldowns into atomic Redis keys is recommended before multi-instance production deployment.
