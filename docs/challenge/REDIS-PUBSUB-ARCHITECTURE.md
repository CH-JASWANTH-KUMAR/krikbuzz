# Krikbuzz Live — Redis Pub/Sub Architecture (G1)

## 1. Architecture Diagram

```mermaid
flowchart LR
  Sim["DemoMatchSimulator (Instance A, DB lock)"] --> PG["PostgreSQL 16 (Authoritative Store)"]
  Sim --> BusA["RedisEventBus A (pub + sub)"]
  BusA -->|"PUBLISH krikbuzz:<env>:match:<id>:events"| Redis["Redis 7 (Pub/Sub Transport)"]
  Redis -->|"PMESSAGE"| SubA["Subscriber A"]
  Redis -->|"PMESSAGE"| SubB["Subscriber B"]
  SubA --> HubA["MatchWebSocketHub A"]
  SubB --> HubB["MatchWebSocketHub B"]
  HubA --> ClientsA["Fans on Instance A"]
  HubB --> ClientsB["Fans on Instance B"]
  SubB -.->|"on gap / reconnect"| PG
```

## 2. Publisher / Subscriber Responsibilities

Each API instance using `RedisEventBus` ([redis-bus.ts](file:///home/chjaswanthkumar/projects/Krickbuzz/apps/api/src/modules/realtime/redis-bus.ts)) maintains:
- **One dedicated publisher connection** for `PUBLISH`.
- **One dedicated subscriber connection** for `PSUBSCRIBE`. Connections are never shared with normal commands.

### Duplicate Broadcast Prevention
When `REDIS_URL` is configured, `publish()` **only** writes to Redis. It does **not** broadcast directly to the local WebSocket hub. Instead, the publisher's own subscriber receives the message once via Redis and forwards it to its local room — guaranteeing every instance (including the publisher) delivers exactly one copy per connected client.

When `REDIS_URL` is unset (and `REDIS_REQUIRED=false` in non-production), `LocalEventBus` delivers events directly in-process.

## 3. Channel Structure & Envelope

- Channel format: `krikbuzz:${APP_ENV}:match:${matchId}:events`
- Pattern subscription: `krikbuzz:${APP_ENV}:match:*:events`
- Environment sanitization isolates `development`, `test`, `staging`, and `production`.
- Zod-validated envelope ([event-schema.ts](file:///home/chjaswanthkumar/projects/Krickbuzz/apps/api/src/modules/realtime/event-schema.ts)):
  `{ eventId, matchId, type, seq?, sourceInstanceId, timestamp, payload }`.
- Supported distributed event types: `ball`, `commentary`, `chat`, `prediction.lock`, `leaderboard`, `match.state`. Connection-specific error frames stay local.

## 4. Local Setup Commands

```bash
pnpm redis:up       # Starts Docker container krikbuzz-redis (redis:7-alpine) on 127.0.0.1:6379
pnpm redis:status   # Shows container state, port binding, and PING result
pnpm redis:health   # Exits 0 only when PONG is returned
pnpm redis:down     # Stops krikbuzz-redis without touching PostgreSQL
```

`pnpm dev` automatically invokes `redis:up` when `REDIS_URL` points to `127.0.0.1`/`localhost`, and skips Docker when `REDIS_URL` points to a remote managed Redis host.

## 5. Environment Variables

| Variable | Purpose |
| --- | --- |
| `REDIS_URL` | Redis connection string (e.g., `redis://127.0.0.1:6379`). Optional in local dev. |
| `REDIS_REQUIRED` | When `true` (or `NODE_ENV=production`), API fails fast if Redis is missing or unreachable. |
| `APP_ENV` | Channel namespace prefix (defaults to `NODE_ENV`). |

## 6. Operational Readiness Endpoint

- `GET /api/health` remains strictly `{ "status": "ok" }` (challenge contract preserved).
- `GET /api/ready` returns event-bus diagnostics: `mode`, `redisConfigured`, `connected`, `publisherStatus`, `subscriberStatus`, `lastConnectedAt`, `instanceId`.

## 7. Failure, Recovery & Authoritative Store

**Why PostgreSQL remains authoritative:** Redis Pub/Sub is fire-and-forget transport with no durability. If a subscriber disconnects briefly, published messages are not buffered by Redis.

1. Durable state (`balls`, `seq`, `innings`, `predictions`, `chat_messages`) is always committed to PostgreSQL **before** publishing to Redis.
2. Each hub tracks `lastSeenBallSeq` per match. If a ball arrives with `seq > lastSeen + 1`, the hub logs a sequence gap and recovers missing balls from PostgreSQL (`getBallsSince`).
3. On Redis subscriber reconnect, `onReconnect` triggers `reconcileActiveRooms()` against PostgreSQL so connected WebSocket clients recover missed deliveries in ascending `seq` order with zero duplicates.
4. Invalid JSON or schema-mismatched messages are rejected and logged without crashing subscribers.

## 8. Verified Two-Instance Test Results

Test file: [redis-pubsub-integration.test.ts](file:///home/chjaswanthkumar/projects/Krickbuzz/apps/api/src/redis-pubsub-integration.test.ts) (run against real `redis:7-alpine`):
- Instance A & B (10 WebSocket clients each, 20 total) received all 7 emitted deliveries (`70` cross-instance deliveries) with exact ascending `seq` and zero duplicates.
- Cross-instance latency: **avg 14.19 ms, p95 18 ms, max 18 ms** (< 1,000 ms).
- Confirmed `ball`, `commentary`, `chat`, `prediction.lock`, and `leaderboard` fan-out across both instances.
- Confirmed invalid payload rejection and subscriber disconnect → repository reconciliation recovery.
- This verifies two-instance pub/sub correctness; it does **not** prove 100,000 concurrent fan capacity.
