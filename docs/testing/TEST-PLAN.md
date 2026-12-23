# Test Plan — Krikbuzz Live

## Test Stack

- **Runner:** Vitest across all workspace packages (`apps/api`, `apps/web`, `packages/shared`, `packages/database`).
- **HTTP integration:** Supertest (`@krikbuzz/api`).
- **Frontend UI:** React Testing Library + `@testing-library/jest-dom` + `jsdom` (`@krikbuzz/web`).
- **Root command:** `pnpm test` runs real tests in every workspace package (no placeholder echo commands).

## Current Coverage (Corrective / Pre-Implementation Phase)

| Package | Test File | What Is Verified |
| --- | --- | --- |
| `@krikbuzz/api` | `apps/api/src/app.test.ts` | `GET /api/health` returns `200` with exact `{ "status": "ok" }`; legacy `/health` and unknown `/api/*` paths return `404` JSON error envelope; error middleware returns `500` JSON without leaking internals |
| `@krikbuzz/shared` | `packages/shared/src/schemas/index.test.ts` | `healthResponseSchema`, `matchStatusSchema`, `predictionBucketSchema`, `wsBallEventSchema`, `wsEnvelopeSchema`, sequence-number validation, and `WS_EVENTS` constants |
| `@krikbuzz/database` | `packages/database/src/config.test.ts` | Pure connection config parsing: valid Postgres URL acceptance, missing URL rejection, invalid protocol/format rejection |
| `@krikbuzz/web` | `apps/web/src/components/ui/button.test.tsx` | Starter `Button` component rendering, variant/size classes, disabled state, click callback (via Testing Library + jsdom) |

## Planned Implementation Test Suites

1. **Auth & RBAC (M1):** Signup defaults to `fan`, login issues valid JWT, duplicate email returns `409`, non-admin calling `POST /api/matches/:id/simulate` returns `403`, missing token returns `401`.
2. **Live Feed & Stats (M2):** Legal vs. extra deliveries, run rate, wickets, `seq` uniqueness and monotonicity across `demo` loop, `GET /api/matches/:id/balls?since=<seq>` ordering and validation.
3. **WebSocket Replay & Fan-out (M3):** 50+ concurrent clients receiving every ball within 1s, reconnect replay race-freedom (`25 → 26..30 → reconnect?since=25`), zero duplicates/gaps.
4. **Predictions & Leaderboard (M4):** Bucket validation (`0-5`, `6-10`, `11+`), duplicate rejection, lock enforcement when over starts, exact (`10`), adjacent (`3`), miss (`0`) scoring, leaderboard ranking order.
5. **Fan Chat & Moderation (M5):** Persistence, realtime broadcast, 5 messages / 10 seconds rate limit (`429`), AI moderation rejection (`422`).
6. **AI Commentary & Ask the Match (M6):** Non-blocking commentary pipeline, grounded numeric answers derived from stored DB records, explicit refusal for unanswerable questions.
7. **Accessibility & UI States (M7):** Loading/empty/error/offline banners, keyboard navigation, screen-reader landmarks & ARIA live announcements.
