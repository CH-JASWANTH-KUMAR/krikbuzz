# Round 2 Challenge Specification — Krikbuzz Live

Authoritative product and contract requirements for **Krikbuzz Live** (a real-time cricket match centre with AI).

## Product Scope

- Live scoreboard
- Ball-by-ball commentary
- Predictions
- Leaderboard
- Fan chat
- Ask the Match AI assistant
- Always-live demo match with ID `demo`

## Mandatory Requirements

### M1 — Authentication and Roles
- Signup and login.
- Roles: `fan` and `admin`.
- Server-side role enforcement (never rely solely on hiding admin UI in the frontend).
- JWT bearer authentication (`Authorization: Bearer <token>`).

### M2 — Live Feed
- Persist every delivery in PostgreSQL.
- Assign strictly increasing per-match integer sequence numbers (`seq`).
- Never reset `seq` when the `demo` match loops.
- Calculate runs, wickets, legal overs, and run rate accurately (handling wides/no-balls properly as non-legal deliveries).

### M3 — Realtime
- Native WebSocket fan-out at `/ws?matchId=<id>&since=<seq>`.
- Every connected fan receives each ball event within **1 second**.
- Reconnect using the client's last received `seq` (`since=<seq>`).
- Replay all missed balls in ascending `seq` order **before** delivering new live events, with no gaps or duplicates.

### M4 — Predictions
- Predict total runs scored in the next over.
- Valid buckets: `0-5`, `6-10`, `11+`.
- Lock predictions when the predicted over begins.
- One prediction per fan per `(match, innings, over)`.
- Scoring:
  - Exact bucket match: **10 points**.
  - Adjacent bucket match: **3 points** (`0-5` ↔ `6-10`, `6-10` ↔ `11+`; `0-5` and `11+` are **not** adjacent).
  - Non-adjacent miss: **0 points**.
- Update leaderboard when an over completes and predictions settle.

### M5 — Fan Chat
- Realtime match-specific chat.
- Rate limit: maximum **5 messages per 10 seconds** per user.
- AI moderation on submitted messages.
- Abusive messages rejected with **HTTP `422`**.

### M6 — AI
- Generate one line of commentary for each ball.
- Commentary generated **only** from that ball's data (no invented context).
- AI commentary generation must **never block** the live feed or WebSocket broadcast.
- **Ask the Match** must answer strictly using stored match data.
- Never invent numerical statistics; derive stats from stored records.
- Explicitly refuse questions that available match data cannot answer.

### M7 — Product Quality
- Responsive mobile-first application.
- Explicit loading, empty, and error states (plus offline/reconnecting states).
- Keyboard accessibility across all interactive controls.
- Screen-reader support (semantic HTML, ARIA labels, polite live announcements).

## Good-to-Have and Bonus Features

- Redis Pub/Sub fan-out across two (or more) API instances.
- AI innings summary with three highlights.
- Wicket push notifications.
- PWA with offline scorecard support.
- Voice input for Ask the Match.

## Evaluation Scoring Breakdown & Walkthrough Questions

> **Note:** Numeric scoring weights and verbatim walkthrough prompt questions from the external challenge handout were not pasted in full in this workspace conversation. Append the exact evaluator rubric table and walkthrough prompts here once referenced from the handout — do not fabricate point weights.

### Prepared Walkthrough Focus Areas
- End-to-end auth & server-side `admin` enforcement (`POST /api/matches/:id/simulate`).
- Demo match `seq` monotonicity across match loops.
- WebSocket reconnect replay race-freedom (`25 → disconnect → 26..30 → reconnect?since=25`).
- Non-blocking AI commentary vs. live delivery broadcast latency (< 1s for 50+ concurrent clients).
- Grounded Ask the Match statistical accuracy and refusal of unanswerable questions.
- Prediction locking, duplicate rejection, and adjacent-bucket scoring (`10` / `3` / `0`).
- Fan chat rate limit (5 msg / 10s) and AI moderation (`HTTP 422`).
