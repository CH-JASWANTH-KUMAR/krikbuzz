# Information Architecture — Krikbuzz Live

Two-level hierarchy engineered around **live cricket comprehension first**, with every secondary experience anchored to the active match.

## Application Hierarchy (Mermaid)

```mermaid
flowchart TD
    Root["Krikbuzz Live"]
    Root --> Home["Home / Match Discovery (/)"]
    Root --> Match["Match Centre (/matches/:id)"]
    Root --> Auth["Authentication"]
    Root --> Admin["Admin Controls (/admin — role: admin)"]

    Home --> Featured["Featured Live Match (demo)"]
    Home --> List["Matches List (Live / Upcoming / Completed)"]

    Match --> Overview["Overview Tab"]
    Match --> Scorecard["Scorecard Tab"]
    Match --> Commentary["Commentary Tab"]
    Match --> Predictions["Predictions Tab"]
    Match --> Leaderboard["Leaderboard Tab"]
    Match --> FanZone["Fan Zone Tab / Side Rail"]
    Match --> Ask["Ask the Match Tab / Side Rail"]

    Overview --> Hero["Match Hero & Live Score"]
    Overview --> ActivePlayers["Current Batters, Bowler & Over Strip"]
    Overview --> RecentBall["Recent Commentary Preview"]
    Overview --> QuickPred["Next-Over Prediction Quick Card"]

    Scorecard --> Bat["Batting Table"]
    Scorecard --> Bowl["Bowling Table"]
    Scorecard --> Extras["Extras & Fall of Wickets"]

    Auth --> Login["Login (/login)"]
    Auth --> Signup["Sign Up (/signup)"]

    Admin --> Sim["Trigger Simulation (POST /api/matches/:id/simulate)"]
    Admin --> Status["Match Sequence & Health Inspector"]
```

## Major Experience Breakdown

- **A. Home / Match Discovery (`/`)** — Compact, score-first entry. Highlights the always-live `demo` match above the fold with team codes, score, overs, status, and primary entry CTA, plus any additional matches from `GET /api/matches`.
- **B. Match Centre (`/matches/[id]`)** — The heart of the product. Persistent match hero header (teams, innings, score/wickets, overs, CRR, target/RRR when chasing, live connection indicator) above match-level navigation tabs.
- **C. Scorecard** — Innings switcher, batting table, bowling table, extras summary, and fall of wickets. On mobile, uses focused column layout + expandable row details instead of cramped 8-column squeezing.
- **D. Ball-by-Ball Commentary** — Reverse-chronological delivery feed grouped by over with crisp event pills (`4`, `6`, `W`, `WD`, `NB`, `•`), async one-line AI commentary, event filters, and smooth auto-update behavior that never hijacks scroll.
- **E. Predictions** — Naturally integrated into Match Centre (Overview quick card + full Predictions tab). Shows active predictably open over, `0-5` / `6-10` / `11+` bucket buttons, lock state, scoring legend (`10` exact / `3` adjacent / `0` miss), and settled history.
- **F. Leaderboard** — Calm, scannable ranking table scoped to the match (`GET /api/matches/:id/leaderboard`) with total points, exact/adjacent counts, subtle rank movement cue, and pinned/highlighted personal rank.
- **G. Fan Zone** — Real-time match-scoped chat (`POST /api/matches/:id/chat` + WS `chat`). Accessible in a desktop side rail alongside Match Centre or via tab on mobile beneath the pinned compact score strip.
- **H. Ask the Match** — Grounded conversational Q&A (`POST /api/matches/:id/ask`) styled in Krikbuzz's navy/blue tokens with suggested chips, verified statistical callouts, and honest refusal states for unanswerable questions.
