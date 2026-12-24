# Krikbuzz Live — Live Provider Reliability & Match Centre (Phase 8.4)

## 1. Root Cause of Listing vs. Match Centre Score Discrepancy
- The Matches listing read `match.scores` persisted in PostgreSQL `scores_json`.
- `buildMatchDetailFromApi()` in `apps/web/src/lib/api/mappers.ts` ignored `match.scores` and derived every match's innings score from `apiBalls` (which is empty for `provider_live` matches), resulting in `0/0 (0.0 ov)`.

## 2. Source-Aware Data Paths
- **`source = "simulated"` (`demo`):** Driven strictly by persisted `balls`, sequential `seq`, server scoring engine, AI commentary, predictions, and Redis Pub/Sub `ball` events.
- **`source = "provider_live"`:** Driven strictly by persisted `scores_json` using `cricketOversToLegalBalls()` (never decimal arithmetic: `11.5` = `71` legal balls) and `resolveTeamForInnings()`. Player-level tables, fake `0`-run partnerships, and fake commentary are never fabricated when `bbbEnabled = false`.

## 3. Realtime `match.snapshot` Event
- Added `"match.snapshot"` to `DISTRIBUTED_EVENT_TYPES` in `apps/api/src/modules/realtime/event-schema.ts` and `hub.ts`.
- `CricketDataSyncService` publishes `match.snapshot` (never fake `ball` events) over Redis Pub/Sub when active provider matches sync.

## 4. Test Database Safety Guard
- `apps/api/src/postgres-integration.test.ts` now compares parsed `hostname`, `port`, and `pathname` of `TEST_DATABASE_URL` against `DATABASE_URL` and skips destructive `TRUNCATE` unless they differ (or `ALLOW_DESTRUCTIVE_TEST_DB=true`).

## 5. Match Card & Match Centre Verification
- Removed the heavy brown `border-l-4 border-l-primary` left rail on `ProviderMatchCard` in favor of clean neutral surfaces, fine borders, and tabular right-aligned scores.
- Verified in Playwright (`1440×900`): `Services vs Haryana` (`/matches/cricketdata_4acbb49d-5eee-4b43-9163-9448d5c89ca2`) renders **`66/0 (11.0 ov)`**, **`CRR 6.00`**, and the honest coverage availability notice with zero console/page errors.
