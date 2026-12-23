# API Contract — Krikbuzz Live

Authoritative HTTP REST contract matching the official Round 2 requirements in [ROUND-2-CHALLENGE.md](../product/ROUND-2-CHALLENGE.md).

All API routes are prefixed consistently with **`/api`**.

> **Status:** Only `GET /api/health` is implemented during the bootstrap/corrective phase. All other routes are documented contracts to be implemented next.

> **Legend:** Each endpoint clearly distinguishes **Required (official contract)** fields from **Proposed (implementation choice)** fields.

---

## Global Conventions

- **Authentication header:** `Authorization: Bearer <token>` (JWT signed/verified by `@krikbuzz/api`).
- **Role model:** `fan` (default on signup) and `admin`. Admin privileges are enforced strictly on the server.
- **Validation:** Zod validation on bodies, path params, and query strings.
- **Proposed Error Envelope:**
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Human-readable error description",
      "details": {}
    }
  }
  ```

---

## 1. Health *(Implemented)*

- **Method & Path:** `GET /api/health`
- **Auth:** Public
- **Role:** Any
- **Required Response (`200 OK`):**
  ```json
  {
    "status": "ok"
  }
  ```
- **Error Behaviour:** Unknown paths (including legacy `/health`) return `404 Not Found`.

---

## 2. Authentication *(Planned)*

### Signup
- **Method & Path:** `POST /api/auth/signup`
- **Auth:** Public
- **Role:** Assigns `fan` server-side (ignore any client-supplied role)
- **Request Body:**
  ```json
  {
    "email": "fan@example.com",
    "password": "secure-password",
    "name": "Cricket Fan"
  }
  ```
- **Validation:** Valid email, non-empty password with minimum length policy, trimmed non-empty name.
- **Required Response Fields (`201 Created`):** `token` (JWT string) and `user` object.
- **Proposed `user` Shape:**
  ```json
  {
    "token": "jwt-token",
    "user": {
      "id": "user-id",
      "email": "fan@example.com",
      "name": "Cricket Fan",
      "role": "fan"
    }
  }
  ```
- **Error Behaviour:** `400` validation failure, `409` duplicate email.

### Login
- **Method & Path:** `POST /api/auth/login`
- **Auth:** Public
- **Request Body:**
  ```json
  {
    "email": "fan@example.com",
    "password": "secure-password"
  }
  ```
- **Required Response Fields (`200 OK`):** `token` and `user`.
- **Error Behaviour:** `400` validation failure, `401` invalid credentials.

---

## 3. Matches & Balls *(Planned)*

### List Matches
- **Method & Path:** `GET /api/matches`
- **Auth:** Public
- **Role:** Any
- **Required Behaviour:** Returns available matches including the always-live demo match with ID `demo`.
- **Proposed Response (`200 OK`):** `{ "matches": [...] }` with status, teams, score summary, innings, legal overs, wickets, and run rate.
- **Error Behaviour:** `500` unexpected database error.

### Get Match Balls Since Sequence
- **Method & Path:** `GET /api/matches/:id/balls?since=<seq>`
- **Auth:** Public
- **Role:** Any
- **Query Validation:** `since` optional non-negative integer (defaults to `0`). Reject negative or non-integer values with `400`.
- **Required Response (`200 OK`):**
  ```json
  {
    "balls": [
      { "seq": 26 }
    ]
  }
  ```
  - Must return balls with `seq > since` in strictly **ascending `seq` order**.
  - Every ball must carry its monotonically increasing integer `seq` (never reset when `demo` loops).
  - Additional cricket fields (innings, over, legal ball number, runs, extras, wicket flag, batter, bowler, commentary) are proposed internal fields alongside `seq`.
- **Error Behaviour:** `400` invalid `since`, `404` unknown match ID.

---

## 4. Predictions *(Planned)*

- **Method & Path:** `POST /api/matches/:id/predictions`
- **Auth:** Required (`Authorization: Bearer <token>`)
- **Role:** `fan` or `admin`
- **Request Body:**
  ```json
  {
    "innings": 1,
    "over": 5,
    "bucket": "6-10"
  }
  ```
- **Validation Rules:**
  - `innings`: positive integer (`1` or `2`).
  - `over`: positive integer corresponding to a future (not yet started) over.
  - `bucket`: enum strictly `"0-5" | "6-10" | "11+"`.
- **Business Rules:**
  - One prediction per fan per `(matchId, innings, over)`.
  - Prediction window **locks** when the predicted over begins.
  - Scoring once the over completes:
    - Exact bucket match: **10 points**
    - Adjacent bucket match (`0-5` ↔ `6-10`, `6-10` ↔ `11+`): **3 points**
    - Otherwise: **0 points**
  - Leaderboard updates immediately upon settlement.
- **Proposed Response (`201 Created`):** Persisted prediction record (`id`, `matchId`, `innings`, `over`, `bucket`, `status`).
- **Error Behaviour:** `400` invalid body/bucket, `401` missing/invalid JWT, `404` match not found, `409` duplicate prediction for same `(user, match, innings, over)` or prediction window already locked (`409`/`422` — standardize on `409 CONFLICT` with clear code `PREDICTION_LOCKED` / `DUPLICATE_PREDICTION`).

---

## 5. Leaderboard *(Planned)*

- **Method & Path:** `GET /api/matches/:id/leaderboard`
- **Auth:** Public (optional token to highlight current user in UI)
- **Role:** Any
- **Required Behaviour:** Returns ranked predictors ordered by total settled prediction points for the match (with deterministic tie-breaking, e.g., exact hits, then earliest achieved timestamp).
- **Proposed Response (`200 OK`):** `{ "leaderboard": [{ "rank", "userId", "name", "points", "exactCount", "adjacentCount" }] }`.
- **Error Behaviour:** `404` unknown match ID.

---

## 6. Fan Chat *(Planned)*

- **Method & Path:** `POST /api/matches/:id/chat`
- **Auth:** Required (`Authorization: Bearer <token>`)
- **Role:** `fan` or `admin`
- **Request Body:**
  ```json
  {
    "text": "What a fantastic over!"
  }
  ```
- **Validation & Rules:**
  - Non-empty trimmed string within length limits.
  - **Rate limit:** Maximum **5 messages per 10 seconds** per user (returns `429 Too Many Requests`).
  - **AI moderation:** Abusive messages are **rejected with HTTP `422 Unprocessable Entity`** and are neither persisted nor broadcast.
  - Accepted messages are persisted and broadcast immediately to match WebSocket subscribers.
- **Proposed Response (`201 Created`):** Saved chat message record (`id`, `matchId`, `userId`, `userName`, `text`, `createdAt`).
- **Error Behaviour:** `400` invalid input, `401` unauthenticated, `404` unknown match ID, `422` moderation rejection, `429` rate limit exceeded.

---

## 7. Ask the Match *(Planned)*

- **Method & Path:** `POST /api/matches/:id/ask`
- **Auth:** Required or public per deployment policy (confirm during implementation; rate-limit in all cases).
- **Request Body:**
  ```json
  {
    "question": "Who is the top scorer?"
  }
  ```
- **Required Response Field (`200 OK`):**
  ```json
  {
    "answer": "The current top scorer is Player A with 64 runs."
  }
  ```
  *(Illustrative example only.)*
- **Grounding Rules:**
  - All numerical statistics **must** be computed deterministically from stored match/ball records, never invented by an LLM.
  - Must explicitly refuse questions that stored match data cannot answer.
- **Error Behaviour:** `400` empty/invalid question, `404` match not found, `429` rate limit, `503` AI provider unavailable.

---

## 8. Simulation *(Planned — Admin Only)*

- **Method & Path:** `POST /api/matches/:id/simulate`
- **Auth:** Required (`Authorization: Bearer <token>`)
- **Role:** **`admin` ONLY** (strict server-side enforcement; `fan` role receives **`403 Forbidden`**).
- **Purpose:** Administrative trigger to advance/simulate deliveries for testing or live demonstrations while preserving monotonically increasing `seq` and persistence invariants.
- **Proposed Response (`200 OK` / `202 Accepted`):** Resulting simulation state / generated ball(s) metadata.
- **Error Behaviour:** `401` unauthenticated, `403` non-admin user, `404` match not found, `400` invalid payload.
