# User Journeys — Krikbuzz Live

End-to-end journeys covering all core Round 2 flows. Visual flow diagrams live in [USER-FLOW-DIAGRAMS.md](../design/USER-FLOW-DIAGRAMS.md).

## Journey 1 — First-Time Fan
- **Starting point:** `/` (Home / Match Discovery)
- **User actions:** Lands on Home → spots featured `demo` live match → clicks/taps "Open Match Centre" → reads hero score, overs, batters/bowler, and recent balls → selects **Commentary** tab.
- **Screen transitions:** `/` → `/matches/demo` (Overview) → `/matches/demo?tab=commentary`
- **System feedback:** Skeleton placeholders during initial fetch, live `LIVE` indicator once WebSocket connects, calm update on each incoming `ball` event.
- **Expected result:** User understands match score in < 2 seconds and follows live commentary effortlessly.
- **Possible failure states:** `GET /api/matches` fails (inline retry banner); WebSocket fails to connect (non-blocking reconnecting banner while REST data remains readable).

## Journey 2 — Returning Fan
- **Starting point:** `/` or bookmarked `/matches/demo`
- **User actions:** Returns to live match → checks current score and status → opens Commentary or Scorecard to catch up on missed deliveries.
- **Screen transitions:** `/` → `/matches/demo` (or direct load of `/matches/demo`)
- **System feedback:** Browser hydrates last known `seq` if available, calls `GET /api/matches/demo/balls?since=<seq>` or connects `/ws?matchId=demo&since=<seq>`, displays "Synced live" indicator once caught up.
- **Expected result:** Zero missed balls and clear certainty that the score is current.
- **Possible failure states:** Stale cached state while offline (explicit "Last updated at … · Offline" banner).

## Journey 3 — Making a Prediction
- **Starting point:** `/matches/demo` (Overview quick card or **Predictions** tab)
- **User actions:** Views next open over → selects bucket (`0-5`, `6-10`, or `11+`) → clicks "Lock in prediction" → sees locked state once the over begins → views settled result and points after the over ends.
- **Screen transitions:** Match Centre → Predictions (inline or tab) → optional Leaderboard jump after settlement.
- **System feedback:**
  - Signed out: prompt to sign in/sign up before submitting.
  - Submitting: button shows pending spinner (prevents double-submit).
  - Success (`201`): clear confirmation badge ("Prediction saved for Innings X · Over Y") + toast.
  - Locked: selector disabled with `Locked — over in progress`.
  - Settled: badge shows `Exact +10 pts`, `Adjacent +3 pts`, or `Missed 0 pts`.
- **Expected result:** User always knows whether their prediction was accepted, locked, or settled.
- **Possible failure states:** Duplicate submission (`409 DUPLICATE_PREDICTION`), over started before submit (`409 PREDICTION_LOCKED`), unauthenticated (`401` → login prompt), network error (preserve selected bucket for retry).

## Journey 4 — Viewing Leaderboard
- **Starting point:** `/matches/demo`
- **User actions:** Selects **Leaderboard** tab → inspects ranked predictors, points, exact hits, adjacent hits → locates own row.
- **Screen transitions:** `/matches/demo` → `/matches/demo?tab=leaderboard`
- **System feedback:** Current user row highlighted with `--surface-selected`; rank movement indicator appears subtly when updated via WebSocket `leaderboard` event.
- **Expected result:** Rankings and personal standing are scannable at a glance.
- **Possible failure states:** Empty leaderboard (friendly empty state inviting fans to submit next-over predictions); API failure (retry button).

## Journey 5 — Joining Fan Discussion (Fan Zone)
- **Starting point:** `/matches/demo` (Fan Zone tab or desktop contextual panel)
- **User actions:** Reads recent messages → types message in composer → clicks "Send" (or presses `Enter`) → receives immediate feedback.
- **Screen transitions:** Stays inside Match Centre so score remains visible.
- **System feedback:**
  - Accepted (`201`): message clears from input and appears via WebSocket `chat` broadcast (or confirmed response deduplicated by ID).
  - Moderation rejection (`422`): message **not** shown in feed; inline error explains it violated community guidelines while letting the user edit/rewrite.
  - Rate limit (`429`): inline notice showing temporary cooldown ("Limit: 5 messages per 10 seconds").
- **Expected result:** Smooth, respectful live discussion without leaving the match.
- **Possible failure states:** Unauthenticated (`401` → inline sign-in CTA), WebSocket disconnected (composer warns before send or disables with reconnect notice).

## Journey 6 — Asking AI (Ask the Match)
- **Starting point:** `/matches/demo` (**Ask the Match** tab or quick action)
- **User actions:** Selects a suggested question chip (e.g., "Who is the top scorer?") or types a question → submits → reads grounded answer.
- **Screen transitions:** Stays inside Match Centre.
- **System feedback:** Typing/thinking skeleton while `POST /api/matches/demo/ask` runs; answer renders with verified stat framing and clear "Based on stored match data" tag. Unsupported questions return a polite refusal explaining what data is missing.
- **Expected result:** Trustworthy statistical answers with zero fabricated numbers.
- **Possible failure states:** Empty prompt (client validation), `429` rate limit, `503` AI unavailable (clear retry message).

## Journey 7 — Reconnecting After Network Loss
- **Starting point:** Active `/matches/demo` session at `seq: 25`
- **User actions:** Network drops while server emits `26..30` → user sees disconnected/reconnecting banner → network returns → user continues watching or taps "Retry now".
- **Screen transitions:** Remains on current Match Centre view (no disruptive redirects).
- **System feedback:**
  1. Banner shifts to `Disconnected — attempting to reconnect` (`--warning-surface` / `--danger-surface`).
  2. Socket reconnects to `/ws?matchId=demo&since=25`.
  3. Subtle `Syncing missed deliveries (26–30)…` status until buffer drains.
  4. Ordered replay `26 → 27 → 28 → 29 → 30 → live` updates scoreboard & commentary cleanly.
  5. Status clears back to `LIVE`.
- **Expected result:** Zero missed balls, zero duplicates, clear user trust in live accuracy.
- **Possible failure states:** Repeated backoff failures (offers manual "Reconnect" button + REST refresh fallback).

## Journey 8 — Admin Simulation Control
- **Starting point:** `/login` → `/admin`
- **User actions:** Admin logs in with `admin` credentials → navigates to Admin Controls → selects match (`demo`) → triggers permitted simulation operation (`POST /api/matches/demo/simulate`) → verifies confirmation and resulting `seq`.
- **Screen transitions:** `/login` → `/admin` → optional link to `/matches/demo`
- **System feedback:** Server enforces `admin` role (`403` for `fan`, `401` if signed out). Non-admin visitors to `/admin` see an explicit Unauthorized state with link back to Home/Match Centre.
- **Expected result:** Controlled demo simulation without exposing privileged endpoints to fans.
- **Possible failure states:** Expired JWT (`401` → prompt re-login), invalid simulation payload (`400`), server error (`500`).
