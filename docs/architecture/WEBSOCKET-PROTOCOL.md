# WebSocket Protocol — Krikbuzz Live

Transport: Native **WebSocket** (`ws`).

## Required Connection Endpoint

```text
/ws?matchId=<id>&since=<seq>
```

Example:

```text
ws://localhost:4000/ws?matchId=demo&since=25
```

- `matchId`: Required match identifier (e.g. `demo`). Missing/invalid `matchId` rejects or closes the socket with a clear close reason/error frame.
- `since`: Optional non-negative integer representing the last `seq` received by the client (defaults to `0` or live tail depending on client state; explicit `since` triggers ordered replay of all balls with `seq > since`).

## Required Ball Event Contract

Minimum required shape:

```json
{
  "type": "ball",
  "seq": 26
}
```

Additional cricket fields (e.g., `matchId`, `innings`, `over`, `ballInOver`, `runs`, `extras`, `isWicket`, `batter`, `bowler`, `commentary`, `scoreSummary`, `timestamp`) may accompany the payload during implementation, **but must never rename or remove `type: "ball"` or integer `seq`**.

## Core Realtime Guarantees

1. **Match-specific subscriptions:** Connections join only the requested `matchId` room.
2. **Strictly increasing per-match `seq`:** Never reset when the `demo` match loops.
3. **Persistence before broadcast:** Every delivery is persisted to PostgreSQL before fan-out.
4. **Latency target:** Every connected client receives each ball within **1 second** (verified across ≥ 50 concurrent clients).
5. **Non-blocking AI commentary:** One-line AI commentary runs asynchronously and updates/attaches without stalling the `ball` delivery broadcast.
6. **Ordered reconnect replay:** Clients reconnect with `since=<lastSeq>` and receive every missed ball strictly in ascending `seq` order **before** any new live event.
7. **Zero gaps, zero duplicates, zero reordering** across the replay-to-live boundary.

## Reconnect Example

1. Client receives ball `seq: 25`.
2. Client disconnects.
3. Server persists & emits balls `26`, `27`, `28`, `29`, `30`.
4. Client reconnects to `/ws?matchId=demo&since=25`.
5. Client receives:
   ```text
   26 → 27 → 28 → 29 → 30 → new live events (31, 32, ...)
   ```

## Race-Safe Replay-to-Live Architecture

Naive "query DB, send replay, then subscribe" loses balls persisted between the DB read and subscribe. Naive "subscribe, send replay, immediately broadcast live" causes duplicates or out-of-order frames.

Implement this **single-writer state machine per socket**:

1. **Validate & enter `BUFFERING` state.** Register the socket in the match's live subscriber set **before** querying PostgreSQL. Any live event emitted while replaying is pushed into the socket's bounded in-memory buffer (not written straight to the wire).
2. **Capture replay watermark & query persisted history.** Read all persisted balls for `matchId` where `seq > since` in `ORDER BY seq ASC`. Record `watermarkSeq` as the highest `seq` returned (or `since` if none).
3. **Emit replay stream.** Send each replayed ball in ascending `seq` order, updating `lastSentSeq`.
4. **Drain & deduplicate buffer.** Atomically sort/filter the socket's buffer for events where `seq > lastSentSeq` (dropping anything `<= lastSentSeq`, eliminating replay/live overlap). Send remaining buffered events in ascending `seq` order, advancing `lastSentSeq`.
5. **Transition to `LIVE` state.** Subsequent events arriving from the single match broadcaster satisfy `seq > lastSentSeq` and are forwarded directly in order. If a buffer overflows during an unusually slow replay, close with a retryable code so the client reconnects cleanly with `since=<lastSentSeq>`.

## Connection Hygiene & Error Handling

- **Heartbeat:** Periodic server `ping` / client `pong` to detect half-open sockets and clean up dead rooms promptly.
- **Invalid query / JSON:** Send `{ "type": "error", "code": "...", "message": "..." }` and close cleanly with appropriate WebSocket close code (`1008` policy/validation error, `1011` internal error).
- **Backpressure:** Monitor `socket.bufferedAmount` to avoid slow consumers stalling the match broadcast loop.
- **Optional horizontal scaling:** With `REDIS_URL` configured, publish persisted ball events via Redis Pub/Sub so two or more API instances fan out to their local WebSocket clients with the same `seq` invariants.

## Planned Additional Event Types

- `chat` — persisted, moderated match chat message
- `commentary` — asynchronous one-line AI commentary attached to an existing ball `seq`
- `prediction.lock` / `prediction.resolved` — prediction lifecycle updates
- `leaderboard` — updated standings after over settlement
- `error` — structured protocol/validation error

*(Note: during the current bootstrap phase, `/ws` is a minimal connection placeholder and does not yet implement replay or room fan-out.)*

## Acceptance Test Scenarios (50+ Simultaneous Clients)

1. **Fan-out latency:** Connect ≥ 50 clients to `/ws?matchId=demo&since=0`; emit deliveries; assert all 50+ receive every `seq` in order within **1,000 ms**.
2. **Staggered reconnect replay:** Disconnect a subset of clients after `seq: 25`, generate `26..30`, reconnect with `since=25` while `31..35` are actively streaming; assert exact sequence `26, 27, 28, 29, 30, 31..35` with zero gaps and zero duplicates.
3. **Demo loop continuity:** Force match rollover/loop; assert `seq` strictly continues increasing without resetting to `1`.
4. **Slow AI isolation:** Delay or fail AI commentary generation; assert live `ball` frames still reach all clients within `< 1s`.
5. **Cleanup:** Abruptly terminate clients; verify room counts drop and no unhandled exceptions occur.
