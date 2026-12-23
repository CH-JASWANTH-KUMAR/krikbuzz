# Phase 5.7 — Cricket-First Art Direction & Homepage Redesign QA

## Problem Diagnosed
The Phase 5.5/5.6 Home page resembled a generic dark SaaS dashboard:
- One oversized uninterrupted blue gradient rectangle showing only `0/0 (0.0 ov)` because `GET /api/matches` did not load ball history on Home.
- Four identical feature shortcut cards beneath the slab.
- Large unused empty region across the bottom half of the `1440×900` viewport.

## Redesign Implemented
1. **Broadcast Global Header (`apps/web/src/components/navigation/app-header.tsx`):**
   - Primary cricket navigation (`Matches`, `Live Match`, `Scorecard`, `Commentary`, `Predictions`, `Ask Match`) with sharp active bottom underline, responsive hiding, live connection pill, and account menu.
2. **Cricket-First Broadcast Home (`apps/web/src/components/match/home-client.tsx`):**
   - Compact live ticker strip (`● LIVE`, series, venue, real synced `seq`).
   - Structured two-column editorial broadcast grid (`lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_380px]`).
   - Solid `#0C2040` featured scoreboard with sharp 4px blue left accent rail (no giant blue gradient slab), `RYT`/`BLC` team monograms, real Innings 1 & Innings 2 scores, `CRR` / `RRR` / `Extras` / `Target` bar, live `THIS OVER` delivery ribbon with run total, and integrated horizontal match section strip (replacing the 4 generic SaaS cards).
   - Real derived `BATTERS` (`R`, `B`, `4s`, `6s`, `SR`) and `CURRENT BOWLER` (`OVERS`, `WKTS/RUNS`, `ECON`) panels below the scoreboard.
   - Right rail with real `LATEST BALLS` commentary feed and real PostgreSQL `STANDINGS` snapshot (`#1 PG Fan · 10 pts`) + `Predict Over` & `Ask Match` CTAs.
   - Live WebSocket feed (`useLiveMatch`) ticks Home ball-by-ball with GSAP `useGSAP()` score readout animation (`prefers-reduced-motion` respected).

## Real Data Verified Live (PostgreSQL 16 + Express API + WebSocket)
- Innings 1 completed cleanly at **10 wickets**: `Royal Titans 205/10 (14.4 ov)`.
- Innings 2 live chase: `Blue Chargers 152/8 (10.5 ov)` → `153/8 (11.0 ov)`, `Target 206`, `CRR 14.03`, `RRR 5.89`, `Extras 8`.
- Standings persisted in PostgreSQL: `#1 PG Fan · 10 pts`.

## Screenshots & Verification
- `docs/design/qa-screenshots/phase-5.7/home-1440x900.png` — overflow: `false`
- `docs/design/qa-screenshots/phase-5.7/home-1280x800.png` — overflow: `false`
- `docs/design/qa-screenshots/phase-5.7/home-390x844.png` — overflow: `false`
- Console errors: `0`
- Page errors: `0`
