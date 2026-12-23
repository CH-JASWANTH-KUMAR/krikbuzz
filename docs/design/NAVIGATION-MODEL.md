# Navigation Model — Krikbuzz Live

Two clean navigation levels prevent clutter and eliminate overlapping bars:

1. **Application-level navigation** — global orientation (`Home`, `Live Match`, `Account`, and role-gated `Admin`).
2. **Match-level navigation** — switching views *within* the active match (`Overview`, `Scorecard`, `Commentary`, `Predictions`, `Leaderboard`, `Fan Zone`, `Ask Match`).

---

## Desktop Navigation (≥ 1024px)

```mermaid
flowchart LR
    Header["App Header (Global Level)"]
    Header --> Brand["Krikbuzz Live Logo (/)"]
    Header --> NavHome["Matches (/)"]
    Header --> NavLive["Live Demo (/matches/demo)"]
    Header --> NavAdmin["Admin (/admin) — admin only"]
    Header --> Conn["WS Connection Badge"]
    Header --> User["User Menu (Login / Signup / Logout)"]

    MatchBar["Match Tabs (Match Level)"]
    MatchBar --> T1["Overview"]
    MatchBar --> T2["Scorecard"]
    MatchBar --> T3["Commentary"]
    MatchBar --> T4["Predictions"]
    MatchBar --> T5["Leaderboard"]

    SideRail["Contextual Side Rail (Desktop ≥ 1280px)"]
    SideRail --> SR1["Fan Zone Chat"]
    SideRail --> SR2["Ask the Match AI"]
```

### Why each item belongs at this level
- **Header:** Only 2–3 navigation links (`Matches`, `Live Demo`, optional `Admin` for admins) plus global `ConnectionIndicator` and `UserMenu`. Keeps header height tight (~56px) and leaves maximum vertical space for cricket data.
- **Match Tabs:** Primary analytical/game views (`Overview`, `Scorecard`, `Commentary`, `Predictions`, `Leaderboard`). On desktop `≥ 1280px`, `Fan Zone` and `Ask Match` coexist in a toggleable contextual right rail so fans can chat or ask AI **without leaving the scoreboard or commentary**. On `1024–1279px`, they appear cleanly as match tabs to avoid narrow columns.

---

## Mobile Navigation (< 768px)

```mermaid
flowchart TB
    Top["Compact Top Bar: Logo + Connection Dot + Account Icon"]
    Sticky["Sticky Compact Score Strip (when hero scrolls out)"]
    MatchTabs["Horizontal Scroll Match Tabs: Overview | Scorecard | Commentary | Predictions | Leaderboard"]
    Content["Active View Content"]
    Bottom["Fixed Bottom Navigation (4 Items)"]
    Bottom --> B1["Matches (/)"]
    Bottom --> B2["Live (/matches/demo)"]
    Bottom --> B3["Fan Zone"]
    Bottom --> B4["Ask AI"]
```

### Why each item belongs at this level
- **Top bar:** Minimal logo, compact live/offline status dot, and profile/auth button (no hamburger drawer hiding primary actions).
- **Sticky score strip:** Guarantees the current score (`142/3 · 15.4 ov`) stays visible when reading deep commentary, chatting in Fan Zone, or asking AI.
- **Bottom navigation (4 items max):** Matches thumb ergonomics for the 4 highest-frequency mobile transitions (`Matches`, `Live`, `Fan Zone`, `Ask AI`), avoiding crowded 6-item bottom bars.
- **Match sub-tabs:** Horizontal scrollable tabs handle `Overview`, `Scorecard`, `Commentary`, `Predictions`, and `Leaderboard` directly inside the Match Centre.
- **Back/return path:** Tapping `Live` in bottom nav always returns immediately to Match Centre Overview.
- **Admin access on mobile:** Available inside the Account menu only when signed in as `admin` — never clutters fan bottom navigation.
