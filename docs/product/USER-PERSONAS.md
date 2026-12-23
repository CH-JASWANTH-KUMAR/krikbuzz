# User Personas — Krikbuzz Live

Six focused personas grounded in the Round 2 requirements ([ROUND-2-CHALLENGE.md](../product/ROUND-2-CHALLENGE.md)).

## 1. Casual Cricket Viewer
- **Main goal:** Check the current score, wickets, overs, and match status in under 2 seconds.
- **Information needed:** Team codes, score/wickets, overs, status/target, required run rate (second innings), who is currently batting/bowling.
- **Frequent actions:** Open app → tap live `demo` match → glance at hero scoreboard → occasionally open Scorecard.
- **Potential navigation difficulties:** Burying live scores beneath marketing sections or crowding the header with competing tabs.
- **How Krikbuzz makes it easier:** Home leads immediately with the featured live `demo` match; mobile uses a sticky compact score strip when scrolling away from the hero.

## 2. Cricket Enthusiast (Ball-by-Ball Follower)
- **Main goal:** Keep the Match Centre open throughout an innings and follow every delivery and AI commentary line in real time.
- **Information needed:** Chronological ball timeline (`seq`), over/ball indicator, event badge (`4`, `6`, `W`, `WD`, `NB`, `•`), one-line commentary, current partnership/over strip, live connection status.
- **Frequent actions:** Stay on Commentary/Overview, switch between Scorecard and Commentary, filter boundaries/wickets, recover after brief network drops.
- **Potential navigation difficulties:** Losing scroll position on every new ball or missing deliveries during disconnects.
- **How Krikbuzz makes it easier:** Commentary is anchored cleanly inside Match Centre; WebSocket reconnects replay missed balls in ascending `seq` order (`since=<lastSeq>`) with a clear status indicator.

## 3. Competitive Fan (Predictions & Leaderboard)
- **Main goal:** Predict runs for the next over (`0-5`, `6-10`, `11+`), verify lock status, earn points (`10` exact / `3` adjacent / `0` miss), and track rank.
- **Information needed:** Next predictably open `(innings, over)`, lock countdown/state, scoring rules reminder, settled results, personal total points & rank.
- **Frequent actions:** Select bucket → submit prediction → monitor lock → inspect settlement result → check Leaderboard.
- **Potential navigation difficulties:** Hunting across unrelated pages for prediction inputs during a live over; ambiguity over whether a pick was saved or locked.
- **How Krikbuzz makes it easier:** Predictions sit directly inside Match Centre (and in a quick desktop side panel on Overview); explicit `Pending` / `Locked` / `Settled (+10 / +3 / 0)` states eliminate silent failures.

## 4. Social Fan (Fan Zone Participant)
- **Main goal:** Share quick match reactions and read community messages alongside the live score.
- **Information needed:** Match-scoped chat messages, author names, timestamps, connection state, clear moderation/rate-limit feedback.
- **Frequent actions:** Open Fan Zone → read recent messages → type & send a message → jump to latest after scrolling up.
- **Potential navigation difficulties:** Losing sight of the live score while chatting, or getting confused when a message is rejected.
- **How Krikbuzz makes it easier:** Desktop keeps chat accessible beside/within Match Centre while mobile keeps the compact score strip pinned above Fan Zone; HTTP `422` (moderation) and `429` (5 msg/10s) return inline, actionable notices.

## 5. Data-Oriented User (Ask the Match)
- **Main goal:** Ask specific statistical or situational questions (e.g., top scorer, economy rate, runs in last 3 overs) and trust the answer.
- **Information needed:** Grounded answer derived from stored match records, verified stat readout, clear refusal when stored data cannot answer.
- **Frequent actions:** Open Ask the Match → click suggested question or type custom question → read answer → return to Scorecard/Commentary.
- **Potential navigation difficulties:** Skepticism of hallucinated AI stats or jarring theme shifts to a purple "AI bot" UI.
- **How Krikbuzz makes it easier:** Ask the Match uses the exact same Krikbuzz navy/blue system, surfaces verified numeric figures inline, and refuses unsupported questions explicitly.

## 6. Admin (Demo Simulation Operator)
- **Main goal:** Sign in securely and trigger controlled simulation operations on the live `demo` match without risking accidental public access.
- **Information needed:** Current match status, latest `seq`, simulation trigger controls, immediate API result/error feedback.
- **Frequent actions:** Log in as `admin` → open protected `/admin` controls → trigger `POST /api/matches/:id/simulate` → confirm new `seq` propagates to Match Centre.
- **Potential navigation difficulties:** Confusing disabled UI with real security or lacking clear feedback when non-admins hit the route.
- **How Krikbuzz makes it easier:** Dedicated protected route gated by both client UX and server-side `admin` RBAC (`403 Forbidden` for `fan`, `401` if unauthenticated).
