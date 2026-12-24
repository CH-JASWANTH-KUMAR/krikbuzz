# Krikbuzz Live — Demo Simulator Rules & Cycle Isolation (Phase 8.6)

## 1. Root Cause of `542/26` in `37.4` Overs
**PostgreSQL data was 100% cricket-valid** — every historical cycle ended cleanly at exact `10` wickets and `≤ 20.0` legal overs:
- Cycle 1, Innings 1: `195/10` (`81` legal balls = `13.3 ov`)
- Cycle 1, Innings 2: `193/10` (`83` legal balls = `13.5 ov`)
- Cycle 2, Innings 1: `190/10` (`80` legal balls = `13.2 ov`)
- Cycle 2, Innings 2: `190/10` (`80` legal balls = `13.2 ov`)
- Cycle 3, Innings 1: `212/9` (`88` legal balls = `14.4 ov`)

**The bug was strictly in the frontend aggregation:**
1. `GET /api/matches/demo/balls?since=0` intentionally returns historical balls across all cycles for lossless `seq` replay.
2. `ApiBallRecord`, `IncomingBallEvent`, and `buildMatchDetailFromApi()` did not carry or filter by `cycleNumber`.
3. `buildMatchDetailFromApi()` summed Cycles 1 + 2 + 3 together for `inningsNumber === 1` (`195 + 190 + 212 = 597`, `10 + 10 + 9 = 29` wickets, `81 + 80 + 88 = 249` legal balls = `41.3 ov`), which also pushed the active prediction over past 20.

## 2. Fix (Zero Data Deleted, Monotonic `seq` Preserved)
- Added `cycleNumber?: number` to `ApiMatchRecord`, `ApiBallRecord`, and `IncomingBallEvent`.
- Filtered `balls` strictly to `match.cycleNumber` inside `LiveMatchProvider` and `buildMatchDetailFromApi()`.
- Added live cycle-rollover detection inside `LiveMatchProvider.handleBall()` so transitioning to Cycle `N + 1` clears `lockedOvers` and resets the active scoreboard cleanly to `0/0 (0.0 ov)` without a page refresh.
- Preserved all historical cycles in PostgreSQL and globally monotonic `seq` numbers.

## 3. Enforced Invariants
- `0 <= wickets <= 10` per innings.
- `0 <= legalBalls <= 120` (`20.0` overs) per T20 demo innings.
- `overs = floor(legalBalls / 6) + "." + (legalBalls % 6)`.
- Wides and no-balls never increment `legalBalls`.
- `seq` strictly increases across all cycles.
