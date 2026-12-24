# Provider Scorecard Integration (Phase 8.8)

## Controlled `/v1/match_scorecard` Probe Result

- **Match tested:** Services vs Haryana (`4acbb49d-5eee-4b43-9163-9448d5c89ca2`)
- **HTTP status:** `200`, `status: success`
- **Quota info:** `{"hitsToday":84,"hitsUsed":10,"hitsLimit":100}` (**10 hits per scorecard request** on the free tier; 16 hits remaining after this probe)
- **Observed payload:**
  - `data.score`: `[{"r":367,"w":8,"o":50,"inning":"Services Inning 1"},{"r":44,"w":1,"o":6.3,"inning":"Haryana Inning 1"}]`
  - `data.scorecard`: 1 innings snapshot returned with `batting` (2 rows), `bowling` (2 rows), `extras`, `totals`, `catching`, `inning`.
  - Batting fields: `batsman: { id, name, cricbuzz_id }`, `"dismissal-text"`, `r`, `b`, `4s`, `6s`, `sr`.
  - Bowling fields: `bowler: { id, name, cricbuzz_id }`, `o`, `m`, `r`, `w`, `nb`, `wd`, `eco`.

## Implementation

- Enhanced `NormalizedBattingRow`, `NormalizedBowlingRow`, `NormalizedInningsScorecard`, and `NormalizedMatchScorecard` in `apps/api/src/modules/cricket-data/models/normalized-cricket-data.ts`.
- Upgraded `parseCricApiScorecard()` in `apps/api/src/modules/cricket-data/parsers/scorecard.parser.ts` with legal-ball helpers (`oversToLegalBalls`, `computeRunRateFromOvers`), `playerId`, `isNotOut`, `noBalls`, `wides`, `extrasDetail`, `totals`, `tossWinner`, `tossChoice`, and computed capability flags (`hasBattingStats`, `hasBowlingStats`).
- Added on-demand cached endpoint `GET /api/matches/:id/scorecard` in `apps/api/src/app.ts` using existing `CricketDataService.getMatchScorecard()` (never polled on startup for all 74 matches).

## Ball-by-Ball (`match_bbb`)

- Not probed during this session to preserve the remaining 16 daily provider hits. Existing demo simulator BBB stays completely separate.
