# Krikbuzz Live Load Testing & 100,000-User Readiness

> **Important:** Current verified local evidence covers **50 concurrent WebSocket clients** (`avgMs=9.00, p95=18ms, max=19ms`) and **2-instance Redis Pub/Sub** (`avgMs=15.17–19.26ms`). This package provides the staging scripts and engineering plan to measure larger tiers progressively; **100,000 concurrent WebSocket capacity is NOT yet proven.**

## Capacity Target Definitions

| Metric | Meaning | Primary Pressure |
| --- | --- | --- |
| 100,000 registered users | Total rows in `users` | Storage, unique indexes, auth security |
| 100,000 monthly active users | Spread over 30 days | Light (trivial for single API + PG) |
| 100,000 simultaneous active users | Browsing REST + cached feeds | CDN, HTTP LB, read-through caching |
| 100,000 simultaneous WebSocket connections | Persistent open TCP/TLS sockets | File descriptors, kernel RAM, WS gateway fan-out, Redis Pub/Sub fan-out |

## Current Architecture Bottlenecks Audited

1. **Single-instance Node.js WebSocket loop (`apps/api/src/websocket/hub.ts`):** Synchronous JSON serialization inside per-socket broadcast loops becomes CPU-bound around ~10k–20k clients per gateway process on typical vCPUs. Mitigation: pre-serialize payload string once per room event and fan out horizontally across multiple WS gateway pods.
2. **Redis Pub/Sub single-node fan-out:** Classic Redis Pub/Sub broadcasts to every subscribed gateway instance (fine at 5–20 gateways, ~1–5k events/min) with at-most-once semantics. Durable PostgreSQL + `since=<seq>` replay remains the source of truth after reconnects.
3. **Database connection pools:** REST API + WS reconnect replays should sit behind PgBouncer in transaction pooling mode and serve hot match snapshots from Redis/CDN cache rather than hitting PostgreSQL per viewer.
4. **Slow-consumer / backpressure:** Add `ws.bufferedAmount` drop/disconnect thresholds before scaling beyond a few thousand clients per node to prevent unbounded heap growth.
5. **Reconnect storms:** Add client jittered exponential backoff (plus CDN edge caching for `/api/matches`) so a gateway restart does not slam PostgreSQL simultaneously.

## Target Staging Architecture (100k Persistent WS)

- **Edge / CDN:** Static assets + WebP media + cached public GET `/api/matches` snapshots.
- **L4/L7 Load Balancer:** WebSocket-upgrade aware (sticky not required since Redis coordinates rooms).
- **WebSocket Gateway Tier:** 8–12 horizontally scaled Node.js processes (~10k–12.5k sockets each, tuned `ulimit -n 65536`, `net.core.somaxconn`).
- **REST API Tier:** Independently scaled Express instances sharing Redis quota/rate limits and PgBouncer.
- **Redis:** Primary Pub/Sub bus (evaluate Redis Sharded Pub/Sub only if measured fan-out saturates a single shard).
- **PostgreSQL + PgBouncer:** Durable source of truth for deliveries, scorecards, predictions, and chat.

## Stepped Ramp Plan (Staging Only)

**Do NOT run 100,000 clients against localhost.** Use distributed Grafana k6 generators across these tiers:

`1,000 → 5,000 → 10,000 → 25,000 → 50,000 → 100,000`

Test both:
- **Hot-match scenario:** 100% subscribed to `MATCH_IDS=demo`.
- **Sharded scenario:** Distributed across `MATCH_IDS=demo,match-2,match-3,match-4`.

## Running the k6 Scripts

```bash
# 1. WebSocket fan-out (default: 100 VUs for 30s against local staging)
k6 run -e WS_URL=ws://127.0.0.1:4000/ws -e MATCH_IDS=demo -e VUS=100 -e DURATION=30s load-tests/ws-fanout.js

# 2. Reconnect & sequence replay recovery
k6 run -e WS_URL=ws://127.0.0.1:4000/ws -e MATCH_ID=demo -e SINCE_SEQ=0 load-tests/ws-reconnect.js

# 3. REST API & chat rate-limit check
k6 run -e API_URL=http://127.0.0.1:4000 -e VUS=50 -e DURATION=30s load-tests/api-load.js
```

## Required Measurements Per Tier

Record for every tier before advancing:
- Connection success rate (%)
- Event delivery latency (p50 / p95 / p99 / max)
- Dropped, duplicate, and out-of-order `seq` counts
- Gateway CPU (%), RSS memory (MB), event-loop delay (ms)
- Redis throughput (msg/s) and CPU
- PostgreSQL active connections and pool wait time
- Network egress (Mbps) and reconnect recovery time
