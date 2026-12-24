# Krikbuzz Live — Real Cricket Data Ingestion (Phase 8.2)

## 1. Root Cause of the Original 25/55 Discrepancy
When inspecting the live repository and local PostgreSQL database at the start of Phase 8.2:
1. `CricketDataOrgProvider.fetchPagedMatches()` already contained offset-based pagination, **but** `CricketDataService.fetchWithCacheAndQuota()` charged only **1 quota hit** per full sync instead of **1 hit per HTTP page** (under-counting a 3-page sync as 1 hit).
2. The local PostgreSQL `matches` table had `0` `provider_live` rows until an explicit sync ran.
3. `GET /api/matches` did not yet support `search` or `page` query parameters or return `lastSyncedAt` / `syncComplete` metadata.
4. `match.parser.ts` missed `won`, `tied`, `draw`, `rain`, `delay`, and `in progress` status rules, and `fetchPagedMatches()` did not expose structured pagination diagnostics (`pagesRequested`, `rowsReceived`, `providerTotalRows`, `syncComplete`).

## 2. Live Provider Sync Verification (Real Data)
Executed a controlled sync against `https://api.cricapi.com/v1/currentMatches` (with `CRICKET_API_KEY` redacted):

| Metric | Observed Value |
| --- | --- |
| Endpoint | `GET /currentMatches?offset=<n>` |
| Pages requested | **3** (dynamic offset: 0, 25, 50) |
| `providerTotalRows` | **72** |
| `rowsReceived` | **72** |
| `upserted` into PostgreSQL | **72** (0 dropped, 0 duplicates) |
| `syncComplete` | **`true`** |
| Live (`provider_live`) | **17** |
| Completed (`provider_live`) | **55** |
| Upcoming (`provider_live`, from `/currentMatches`) | **0** |
| Simulated `demo` match | **1** (untouched) |
| `bbbEnabled = false` (still visible in listing) | **72 / 72** |
| Quota hits charged locally for this sync | **3** (1 per page) |
| Provider-reported daily usage | **43 / 100** (`37` usable hits remaining above `20` reserve) |
| Adaptive refresh interval | **3,323,077 ms (~55.4 min)** (`80 usable / 3 pages = 26 full syncs/day`) |

## 3. Architecture & Safeguards
- **Pagination (`cricketapi.provider.ts`):** Advances `offset` by actual returned `data.length`, protects against repeated offsets/infinite loops via `seenOffsets`, stops on empty page / `offset >= totalRows` / `maxPages`, records `paginationCompleteUnconfirmed` if `totalRows` is absent.
- **Per-page quota tracking (`cricket-data.service.ts`):** Calls `quota.canRequest(1)` and `quota.recordAttempt(1)` inside `onBeforePage` before every HTTP page request, prevents overlapping sync jobs (`syncInFlight`), and computes `computeAdaptiveRefreshIntervalMs(usableDailyLimit, pagesRequested)`.
- **Status normalization (`match.parser.ts`):** Explicit `normalizeCricApiStatus()` classifying `completed` (`won`, `abandoned`, `cancelled`, `no result`, `tied`, `draw`), `innings_break` (`innings break`, `stumps`, `lunch`, `tea`, `rain`, `delay`), `live`, and `upcoming`, while preserving raw `statusText`.
- **Capability transparency:** Matches with `bbbEnabled = false` remain fully visible in PostgreSQL and `GET /api/matches` with honest capability flags (`hasScore`, `hasScorecard`, `hasBallByBall: false`, `hasCommentary: false`). Fake ball-by-ball events are never generated for provider matches.
- **API listing (`GET /api/matches`):** Supports `source`, `status`, `format`, `competition`, `search`, `page`, `limit`, `offset`, returning `total`, `page`, `limit`, `offset`, `lastSyncedAt`, and `syncComplete`.

## 4. Verification Breakdown
- **Verified using real provider data + real PostgreSQL:** 72/72 `/currentMatches` records imported across 3 pages, 17 live / 55 completed / 1 simulated `demo` untouched, 3 hits charged accurately.
- **Tested using fixtures/unit tests:** `cricket-data.test.ts` (12 tests covering pagination, dedup, status normalization, error redaction, weighted detail costs, cache/backoff, idempotent upserts).
- **Known limitations:** Free CricAPI tier returned `bbbEnabled = false` on all 72 current matches; `/match_scorecard` and `/match_squad` cost 10 hits each and are fetched only on demand. Upcoming fixtures come from `/matches` (capped at 2 pages because `totalRows` exceeds 17,000).
