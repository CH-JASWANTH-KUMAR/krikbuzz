# Screen Specifications — Krikbuzz Live

Detailed specifications and low-fidelity textual wireframes for all **11 required screens**. Every screen uses the Crickchamp-inspired navy/blue tokens from [DESIGN-TOKENS.md](./DESIGN-TOKENS.md).

---

## Low-Fidelity Wireframes (Key Screens)

### Home / Match Discovery (`/`) — Desktop
```text
+-------------------------------------------------------------------+
| [Krikbuzz Live]   Matches   Live Demo        [● LIVE] [Sign in]   |
+-------------------------------------------------------------------+
|  FEATURED LIVE MATCH                                              |
|  +-------------------------------------------------------------+  |
|  | LIVE · DEMO                       T20 · 2nd Innings         |  |
|  | TEAM A   164/6 (20.0)                                       |  |
|  | TEAM B   142/4 (16.4)  CRR 8.52 · Need 23 off 20 · RRR 6.90 |  |
|  |                                     [ Open Match Centre ]   |  |
|  +-------------------------------------------------------------+  |
|                                                                   |
|  ALL MATCHES                                                      |
|  +--------------------+  +--------------------+                   |
|  | Match Card         |  | Match Card         |                   |
|  +--------------------+  +--------------------+                   |
+-------------------------------------------------------------------+
```

### Match Centre Overview (`/matches/demo`) — Desktop (≥ 1280px)
```text
+-------------------------------------------------------------------+
| [Krikbuzz Live]   Matches   Live Demo        [● LIVE] [User ▼]    |
+-------------------------------------------------------------------+
| [ Overview ] [ Scorecard ] [ Commentary ] [ Predictions ] [Board] |
+----------------------------------------------+--------------------+
|  MATCH HERO (--match-hero-*)                 | [Fan Zone][Ask AI] |
|  LIVE · DEMO · 2nd Innings                   |                    |
|  TEAM B  142/4  (16.4 ov)                    |  Fan A: Great shot |
|  Target 165 · Need 23 off 20 · RRR 6.90      |  Fan B: 6 coming!  |
|  ------------------------------------------  |                    |
|  Batters: Player X 58*(39)  Player Y 19*(14) |                    |
|  Bowler:  Bowler Z 3.4-0-28-2 (7.64)         |                    |
|  This Over: [1] [4] [•] [6]                  |                    |
+----------------------------------------------+                    |
|  NEXT-OVER PREDICTION (Innings 2 · Over 18)  |                    |
|  [ 0-5 ]   [ 6-10 ]   [ 11+ ]   [ Lock in ]  |                    |
|  Exact +10 pts · Adjacent +3 pts · Miss 0    |                    |
+----------------------------------------------+  [Type message...] |
|  RECENT COMMENTARY                           |  [     Send      ] |
|  16.4  [6]  Launched over long-on...         |                    |
|  16.3  [•]  Short of a length, defended...   |                    |
+----------------------------------------------+--------------------+
```

### Match Centre — Mobile (< 768px)
```text
+---------------------------------+
| Krikbuzz         [●] [Account]  |
+---------------------------------+
| 142/4 (16.4)  TEAM B · RRR 6.90 | <- Sticky strip when scrolled
+---------------------------------+
| Overview | Scorecard | Comm |...| <- Horizontal scroll tabs
+---------------------------------+
|  MATCH HERO                     |
|  TEAM B  142/4 (16.4)           |
|  Need 23 off 20 · CRR 8.52      |
|  Over: [1] [4] [•] [6]          |
+---------------------------------+
|  NEXT-OVER PREDICTION           |
|  [ 0-5 ] [ 6-10 ] [ 11+ ]       |
|  [ Lock in prediction ]         |
+---------------------------------+
|  RECENT COMMENTARY              |
|  16.4 [6] Launched over...      |
+---------------------------------+
| [Matches] [Live] [Chat] [Ask]   | <- Fixed 4-item bottom nav
+---------------------------------+
```

---

## Screen 1: Home / Match Discovery (`/`)
- **Purpose:** Instant entry point to the always-live `demo` match and any other listed matches.
- **User intent:** Find what is live right now and jump into it with one click/tap.
- **Layout:** Compact AppHeader → Featured Live Match hero card (`demo`) → Grouped Match Cards (Live / Upcoming / Completed) → minimal footer.
- **Primary elements:** Live status badge, team codes, current score/wickets, overs, status/target line, clear `Open Match Centre` CTA.
- **Secondary elements:** Venue/format metadata, match start time for upcoming fixtures.
- **Interactions:** Click/tap card or CTA to enter `/matches/:id`; retry button if fetch fails.
- **Navigation:** Links to `/matches/:id`, `/login`, `/signup`, `/admin` (if admin).
- **Data dependencies:** `GET /api/matches`.
- **Responsive behaviour:** Featured card full-width on all sizes; secondary matches grid is 3 cols desktop, 2 cols tablet, 1 col mobile.
- **Accessibility:** Semantic `<main>` + headings; entire match card uses a clear accessible link/button name rather than nested interactive traps.
- **States:** Initial skeleton cards, empty ("No matches scheduled"), API error with retry, offline banner if disconnected.

## Screen 2: Match Centre — Overview (`/matches/:id`)
- **Purpose:** Primary live broadcast cockpit — answer "what is happening right now?" in < 2 seconds.
- **User intent:** Track score, active batters/bowler, current over, latest commentary, and place next-over prediction.
- **Layout:** MatchTabs → MatchHero (gradient) → CurrentOver & PlayerSummary → Quick PredictionSelector → Recent BallEvent preview (+ contextual Fan Zone / Ask AI rail on `≥ 1280px`).
- **Primary elements:** Large tabular score/wickets, overs, CRR, target/RRR (2nd innings), active batters & bowler, current over ball pills.
- **Secondary elements:** Match metadata, toss/venue info, scoring legend under prediction card.
- **Interactions:** Switch tabs, place quick prediction, tap "View all commentary" or "Full scorecard".
- **Navigation:** All MatchTabs + side rail toggle (`Fan Zone` / `Ask Match`).
- **Data dependencies:** `GET /api/matches`, `GET /api/matches/:id/balls?since=0`, WS `/ws?matchId=:id&since=<seq>`.
- **Responsive behaviour:** 2-column with side rail (`≥ 1280px`), single main column (`768–1279px`), stacked with sticky score strip & bottom nav (`< 768px`).
- **Accessibility:** `aria-live="polite"` for wickets/innings breaks/connection state changes (never flooding every dot ball); tabular numerals.
- **States:** Skeleton hero, live connected, disconnected/reconnecting banner, syncing missed balls indicator, error retry.

## Screen 3: Match Centre — Scorecard (`/matches/:id?tab=scorecard`)
- **Purpose:** Full statistical breakdown of batting, bowling, extras, and fall of wickets.
- **User intent:** Inspect individual player figures accurately across innings.
- **Layout:** Innings switcher tabs → BattingScorecard → ExtrasSummary & Total → BowlingScorecard → FallOfWickets.
- **Primary elements:** Batter name, dismissal text, `R`, `B`, `4s`, `6s`, `SR`; Bowler name, `O`, `M`, `R`, `W`, `ECON`.
- **Secondary elements:** Extras breakdown (wd, nb, b, lb), Fall of Wickets chips (`1-24, 3.2 ov`).
- **Interactions:** Switch Innings 1 / Innings 2; on mobile tap batter row to reveal secondary stats (`4s`, `6s`, `SR`) if hidden.
- **Navigation:** Stays within Match Centre with hero/sticky score strip accessible.
- **Data dependencies:** Derived deterministically from `GET /api/matches/:id/balls?since=0` + live WS `ball` updates.
- **Responsive behaviour:** Full tables on desktop/tablet; mobile uses clean compact core columns (`Batter`, `R (B)`, `SR`) + expandable row or horizontal scroll with sticky first column (never microscopic compressed text).
- **Accessibility:** Proper `<table>`, `<caption>`, `<th scope="col|row">`, keyboard-operable innings tabs and row toggles.
- **States:** Loading table skeletons, pre-match empty state ("Innings has not started"), error retry.

## Screen 4: Match Centre — Commentary (`/matches/:id?tab=commentary`)
- **Purpose:** Chronological ball-by-ball story with one-line AI commentary.
- **User intent:** Read what just happened and spot boundaries/wickets immediately.
- **Layout:** Filter chips (`All`, `Boundaries`, `Wickets`) → Over summary dividers → Reverse-chronological `BallEvent` rows.
- **Primary elements:** Over.ball label (`16.4`), colour+text outcome pill (`4`, `6`, `W`, `WD`, `NB`, `•`), bold outcome headline, one-line commentary text.
- **Secondary elements:** Runs/wickets tally at end of each over, subtle `Pending commentary…` line when AI is still generating asynchronously.
- **Interactions:** Filter by event type; if scrolled down reading older overs, new balls show a "N new deliveries — jump to latest" chip instead of yanking scroll.
- **Navigation:** Stays inside Match Centre.
- **Data dependencies:** `GET /api/matches/:id/balls?since=<seq>`, WS `ball` + async `commentary`.
- **Responsive behaviour:** Comfortable max-width reading measure on desktop (~68–76ch); full-width stacked rows on mobile.
- **Accessibility:** Colour never alone (every pill carries text label); logical heading order per over.
- **States:** Skeleton rows, empty ("Waiting for first delivery"), syncing missed balls after reconnect, AI commentary delayed fallback (shows factual ball summary immediately!).

## Screen 5: Predictions (`/matches/:id?tab=predictions`)
- **Purpose:** Full view for next-over run prediction (`0-5`, `6-10`, `11+`), rules, and settled history.
- **User intent:** Submit a confident prediction before lock and verify points earned.
- **Layout:** PointsSummary banner → Active PredictionSelector card (target innings & over, lock status, 3 bucket buttons, Submit CTA, scoring rules) → Settled/Locked prediction history list.
- **Primary elements:** Target `(Innings, Over)`, bucket buttons (`0-5`, `6-10`, `11+`), lock countdown/status, clear result badges (`+10 Exact`, `+3 Adjacent`, `0 Missed`).
- **Secondary elements:** Compact scoring explainer (`0-5 ↔ 6-10 ↔ 11+`; `0-5` and `11+` are not adjacent).
- **Interactions:** Select one bucket → click `Lock in prediction` → pending state → confirmed/locked/settled state.
- **Navigation:** Quick link to Leaderboard tab after settlement.
- **Data dependencies:** `POST /api/matches/:id/predictions`, WS `prediction.lock` & `prediction.resolved`.
- **Responsive behaviour:** 3 equal-width bucket buttons side-by-side on desktop/tablet/mobile (`min-h-[44px]` touch target).
- **Accessibility:** Radio-group semantics (`role="radiogroup"`), visible `--ring` focus, explicit status text announced via `aria-live="polite"`.
- **States:** Signed-out prompt, empty history, submitting, saved (`201`), duplicate (`409`), locked (`409`), settled (`10`/`3`/`0`), error retry.

## Screen 6: Leaderboard (`/matches/:id?tab=leaderboard`)
- **Purpose:** Show match prediction rankings calmly and transparently.
- **User intent:** See top predictors and check own rank and points.
- **Layout:** UserRankCard (if authenticated) → LeaderboardTable (`Rank`, `Fan`, `Points`, `Exact`, `Adjacent`).
- **Primary elements:** Rank number, display name, total points (tabular bold), highlighted row for current user (`--surface-selected`).
- **Secondary elements:** Exact (+10) / Adjacent (+3) breakdown, subtle rank delta cue; sparse CC0 3Dicon trophy/medal accent permitted for top rank or empty state only.
- **Interactions:** Sort/inspect rows cleanly; tap "Make a prediction" if empty.
- **Navigation:** Inside Match Centre tabs.
- **Data dependencies:** `GET /api/matches/:id/leaderboard`, WS `leaderboard`.
- **Responsive behaviour:** Full columns on desktop/tablet; mobile merges secondary hit counts cleanly into sub-label under fan name.
- **Accessibility:** Semantic table, never colour-only rank arrows (include `+2`/`-1` text and `aria-label`).
- **States:** Loading skeletons, empty ("No predictions settled yet"), unauthenticated browseable view, error retry.

## Screen 7: Fan Zone (`/matches/:id?tab=fan-zone` & desktop side rail)
- **Purpose:** Live match-specific community chat with safe moderation and rate limiting.
- **User intent:** Read reactions and send messages without losing the live score.
- **Layout:** Header with connection status → Scrollable ChatMessage list → Jump-to-latest pill (when scrolled up) → ChatComposer (`textarea` + `Send` button) + inline ModerationFeedback.
- **Primary elements:** Author name, timestamp, message body, composer input & send button.
- **Secondary elements:** Subtle rate-limit hint (`Max 5 messages per 10s`).
- **Interactions:** Enter to send (Shift+Enter newline or single-line input); auto-scroll only when near bottom.
- **Navigation:** Side rail on `≥ 1280px`, tab on tablet, dedicated bottom-nav view on mobile (under sticky score strip).
- **Data dependencies:** `POST /api/matches/:id/chat`, WS `chat`.
- **Responsive behaviour:** Fixed comfortable height inside desktop rail; full viewport minus sticky score strip & bottom nav on mobile so keyboard stays usable.
- **Accessibility:** Labeled composer, `role="alert"` for `422` moderation / `429` rate-limit rejections, pause auto-scroll when reading history.
- **States:** Empty ("Start the match conversation"), unauthenticated read-only + sign-in CTA, sending, moderation rejection (`422` — draft retained), rate limit (`429`), disconnected warning.

## Screen 8: Ask the Match (`/matches/:id?tab=ask` & desktop side rail)
- **Purpose:** Grounded AI Q&A over live stored match data.
- **User intent:** Get trustworthy, verified answers to cricket questions without digging through tables.
- **Layout:** Intro line → SuggestedQuestion chips (`Who is the top scorer?`, `Best economy rate?`, `Runs in last 3 overs?`) → Conversation thread (user question + `AIMessage` with `VerifiedStat` highlights or `UnsupportedAnswer`) → Question composer.
- **Primary elements:** Question input, submit CTA, grounded answer text, "Derived from stored match data" note.
- **Secondary elements:** Suggested chips, subtle disclaimer for unsupported questions.
- **Interactions:** Tap chip or submit custom question; preserve question on error for easy retry.
- **Navigation:** Side rail toggle on `≥ 1280px`, tab on tablet, bottom-nav item on mobile.
- **Data dependencies:** `POST /api/matches/:id/ask`.
- **Responsive behaviour:** Same clean Krikbuzz navy/blue surface hierarchy (no purple AI theme) across all breakpoints.
- **Accessibility:** Labeled input, polite announcement when answer arrives, keyboard-focusable chips.
- **States:** Initial empty with chips, loading/thinking skeleton, verified answer, unsupported refusal state, `429` rate limit, `503` AI unavailable.

## Screen 9: Sign Up (`/signup`)
- **Purpose:** Create a `fan` account to submit predictions and post in Fan Zone.
- **User intent:** Register quickly with email, password, and display name.
- **Layout:** Minimal centred card on `--background` → Krikbuzz logo → Name, Email, Password fields → `Create account` CTA → link to `/login`.
- **Primary elements:** Form fields with visible labels, inline validation errors, primary submit button.
- **Secondary elements:** Clear password guidance, link to switch to Login.
- **Interactions:** Client Zod validation + `POST /api/auth/signup`; on `201`, stores session token and redirects back to previous match route or `/matches/demo`.
- **Navigation:** `/login`, `/`.
- **Data dependencies:** `POST /api/auth/signup`.
- **Responsive behaviour:** Single focused column (`max-w-md`) with comfortable mobile padding and password-manager autocomplete support.
- **Accessibility:** Proper `<label htmlFor>`, `autoComplete`, focus moves to error summary on multi-field failure.
- **States:** Idle, submitting, validation errors (`400`), duplicate email (`409`), network error.

## Screen 10: Login (`/login`)
- **Purpose:** Authenticate existing `fan` or `admin` users.
- **User intent:** Sign in and resume match participation immediately.
- **Layout:** Minimal centred card → Email & Password fields → `Sign in` CTA → link to `/signup`.
- **Primary elements:** Labels, inline errors, submit button.
- **Secondary elements:** Return-to-match context notice if redirected from Prediction/Chat/Admin.
- **Interactions:** `POST /api/auth/login`; redirects `admin` to `/admin` (if coming from there) or `/matches/demo`.
- **Navigation:** `/signup`, `/`.
- **Data dependencies:** `POST /api/auth/login`.
- **Responsive behaviour:** Single focused column (`max-w-md`).
- **Accessibility:** Password-manager friendly (`autoComplete="email"`, `"current-password"`), never disables paste.
- **States:** Idle, submitting, invalid credentials (`401`), network error.

## Screen 11: Admin Controls (`/admin`)
- **Purpose:** Protected operational panel for `admin` users to control demo simulation.
- **User intent:** Inspect current `seq`/status and trigger `POST /api/matches/:id/simulate`.
- **Layout:** Protected header → Match summary (`demo`, current status, latest `seq`) → Simulation trigger controls → Action log / last response feedback → Link to view live `/matches/demo`.
- **Primary elements:** Match selector (default `demo`), primary trigger button, latest `seq` readout, status feedback.
- **Secondary elements:** API health status (`GET /api/health`).
- **Interactions:** Confirm/trigger simulation; server strictly verifies `admin` role.
- **Navigation:** Back to `/` or `/matches/demo`.
- **Data dependencies:** `GET /api/health`, `GET /api/matches`, `POST /api/matches/:id/simulate`.
- **Responsive behaviour:** Clean single-column or 2-card grid on desktop, stacked on mobile.
- **Accessibility:** Explicit role/auth error messaging, disabled pending state to avoid accidental rapid double-triggers.
- **States:** Unauthenticated (redirect/prompt `/login`), `403` Unauthorized (`fan` role sees clear refusal + link home), loading, triggering, success confirmation with new `seq`, error.
