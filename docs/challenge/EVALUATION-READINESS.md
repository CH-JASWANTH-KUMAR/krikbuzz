# Krikbuzz Live — Evaluation Readiness & Walkthrough Guide

Authoritative Phase 8.0 engineering walkthrough covering the Round 2 challenge requirements, verified test results, architecture, failure recovery, and honest scaling analysis.

## 1. System Architecture & Data Flow

```mermaid
flowchart LR
  Sim["DemoMatchSimulator (3s interval + DB lock)"] --> PG["PostgreSQL 16 (Drizzle ORM)"]
  Sim --> Hub["MatchWebSocketHub (single-serialize fan-out)"]
  Sim -.->|"bounded async queue (max 2, retries)"| Gemini["Gemini 2.5 Flash"]
  Gemini -->|"commentary / innings summary"| PG
  Gemini --> Hub
  Hub -->|"ws /ws?matchId=demo&since=seq"| Clients["50+ Connected Fans"]
  API["Express 5 REST API"] --> PG
  API --> Gemini
  CricAPI["CricketData.org / CricAPI v1"] -->|"separate provider_live source"| PG
```

- **External provider separation:** Real CricketData.org fixtures use `source = "provider_live"` (72/72 `/currentMatches` synced across 3 pages into PostgreSQL: 17 live, 55 completed; see [REAL-CRICKET-DATA-INGESTION.md](file:///home/chjaswanthkumar/projects/Krickbuzz/docs/challenge/REAL-CRICKET-DATA-INGESTION.md)). The demo simulator runs strictly on `matchId = "demo"` (`source = "simulated"`). Fake deliveries are never injected into real matches.
- **Persistence before broadcast:** Every ball event is written inside a PostgreSQL transaction locking the `matches` row (`FOR UPDATE`), assigned a monotonically increasing integer `seq`, and updated atomically in `innings` aggregates **before** WebSocket fan-out.

## 2. Continuous Demo Match Cycles

- `matchId = "demo"` remains externally stable forever.
- Migration `0002_demo_cycles_and_summaries.sql` adds `cycle_number` to `matches`, `innings`, `balls`, and `predictions`, plus the `innings_summaries` table for G2.
- When Innings 1 completes (10 wickets or 20 legal overs), the simulator persists its G2 summary asynchronously and transitions to Innings 2 with `target = runs + 1`.
- When Innings 2 completes (target reached, 10 wickets, or 20 legal overs), the simulator broadcasts `status: "completed"`, persists the Innings 2 summary asynchronously, then calls `advanceDemoCycle("demo")`:
  - Increments `cycle_number` transactionally.
  - Creates fresh `innings` rows for the new cycle.
  - **Never deletes history** and **never resets `nextSeq`** (monotonic `seq` across cycles).
- Predictions enforce `UNIQUE(user_id, match_id, cycle_number, innings_number, over_number)` so identical over numbers across cycles never collide or mix during settlement.

## 3. Verified Completion Matrix

| Requirement | Status | Evidence |
| --- | --- | --- |
| **M1** Auth & server-side RBAC | **Verified** | Signup (`role: "fan"` enforced server-side), login, JWT Bearer, `401`/`403` on `/api/matches/:id/simulate` (`api-integration.test.ts`). |
| **M2** Sequenced ball feed & scoring | **Verified** | PostgreSQL `FOR UPDATE` row lock, `UNIQUE(match_id, seq)`, wides/no-balls/byes/leg-byes, max 10 wickets / 20 overs, continuous `cycle_number` (`phase8-integration.test.ts`, `postgres-integration.test.ts`). |
| **M3** WebSocket fan-out & replay | **Verified** | **50 concurrent clients**, 6 rounds (300 deliveries): **avg 7.78 ms, p95 12 ms, p99 13 ms, max 13 ms** (< 1,000 ms). 10-client disconnect + replay → live transition with zero gaps/duplicates. |
| **M4** Predictions & leaderboard | **Verified** | `0-5`/`6-10`/`11+` buckets, `10`/`3`/`0` scoring, lock on first legal ball, duplicate `409`, cycle-isolated settlement, leaderboard API (`api-integration.test.ts`, `phase8-integration.test.ts`). |
| **M5** Fan chat & moderation | **Verified** | 5 msg / 10s limit (`429`), real **Gemini 2.5 Flash** moderation live-tested (clean → `allowed: true`, abusive → `allowed: false` / HTTP `422`), fail-closed `503` when unavailable. |
| **M6** AI commentary & Ask Match | **Verified** | Non-blocking bounded async queue (concurrency 2, max 2 retries, never blocks ball broadcast). Live Gemini 2.5 Flash commentary, grounded Ask Match, numeric hallucination validator, exact refusal `"Insufficient stored match data to answer that question."`. |
| **M7** Product quality | **Verified** | Dark charcoal/copper & light neutral themes, responsive layouts (`390×844` and `1440×900`), accessible states, Next.js 16 Partial Prerender. |
| **G1** Redis Pub/Sub (2+ instances) | **Verified** | Real `redis:7-alpine` container (`krikbuzz-redis`). Two independent API instances (`api-A`, `api-B`) with 10 WS clients each: **70 cross-instance deliveries, avg 14.19 ms, p95 18 ms, max 18 ms**, zero duplicates, all event types (`ball`, `commentary`, `chat`, `prediction.lock`, `leaderboard`), invalid payload rejection, and subscriber disconnect → repository recovery verified in `redis-pubsub-integration.test.ts`. |
| **G2** AI innings summary | **Verified** | Persisted in `innings_summaries`, exposed via `GET /api/matches/:id/summaries`, live Gemini 2.5 Flash output validated against stored facts (`source: "gemini"`). |

## 4. Three Official Walkthrough Questions

### Q1: How does a reconnecting fan recover every missed ball without gaps or duplicates?
`MatchWebSocketHub` implements a race-safe **BUFFERING → LIVE** state machine per socket on `/ws?matchId=<id>&since=<seq>`:
1. Register the socket in the room in `BUFFERING` state **before** querying PostgreSQL.
2. Query persisted balls with `seq > since ORDER BY seq ASC`. Any new live arrivals during the query are appended to the socket's bounded `buffer` rather than written out of order.
3. Emit the replay slice sequentially, advancing `client.lastSentSeq`.
4. Drain `client.buffer` sorted ascending, filtering strictly to `ev.seq > client.lastSentSeq`.
5. Transition the socket to `LIVE` mode.

Verified in `phase8-integration.test.ts` with 10 clients disconnecting mid-stream, missing 4 deliveries, reconnecting with `since=<lastSeq>`, and receiving 2 additional live deliveries with exact sequence equality.

### Q2: How do you prevent AI from inventing statistics?
Ask Match uses a **retrieve-before-generate + numeric validation** pipeline:
1. `extractGroundedContext()` classifies the question and queries verified facts strictly from stored PostgreSQL ball rows (scoped to the active `cycleNumber`).
2. Unsupported questions or missing data immediately return `"Insufficient stored match data to answer that question."` **before** calling Gemini.
3. Supported questions pass **only** the structured JSON facts to Gemini 2.5 Flash.
4. `validateNumericGrounding()` extracts every number from the LLM response and verifies it exists in the retrieved facts. If Gemini introduces any unsupported number, times out, or errors, the API falls back cleanly to the deterministic fact-derived sentence.

### Q3: What breaks first at 100,000 simultaneous fans?
The local 50-client test (`max 13 ms`) proves single-node fan-out efficiency at small scale — it does **not** prove 100,000-fan capacity. At 100k concurrent WebSocket connections, the first bottlenecks in order are:
1. **Single Node.js process limits:** File descriptors (`ulimit`), TCP socket memory (~2–5 GB for 100k idle TLS sockets + per-client buffers), and synchronous event-loop broadcast serialization CPU time.
2. **Database read storms on mass reconnect:** If a brief network blip drops 50k clients at once, 50k concurrent `SELECT * FROM balls WHERE seq > $1` queries will saturate PostgreSQL connection pools unless replay is served from an in-memory/Redis ring buffer or CDN-cached recent snapshot.
3. **Architecture to scale to 100k:**
   - Run ~10–20 stateless WebSocket edge nodes behind a Layer-4/7 load balancer (5k–10k sockets per node).
   - Use **Redis Pub/Sub** (or NATS/Kafka) to fan out each persisted ball once from the leader simulator to all edge nodes.
   - Keep **PostgreSQL** write volume tiny (1 delivery every 3 seconds = ~0.33 writes/s; only chat/predictions scale with fans, batched or partitioned by `match_id`).
   - Partition reconnect replay with a hot Redis Stream / ring buffer of the latest ~500 deliveries per match, falling back to indexed PostgreSQL reads for deep history.
   - Enforce slow-consumer disconnects (`bufferedAmount` cap) so one stalled mobile client cannot bloat edge memory.
