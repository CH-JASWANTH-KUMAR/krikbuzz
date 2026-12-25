# Realtime Acceptance Verification (Phase 8.15)

## Environment Status

- **Redis (`127.0.0.1:6379`):** **UP** — real Pub/Sub integration verified.
- **PostgreSQL (`127.0.0.1:54329`):** **DOWN** (`ECONNREFUSED`) during this session — database integration tests were not executed against live Postgres.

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
