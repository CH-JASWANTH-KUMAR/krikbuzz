<div align="center">

# KRIKBUZZ LIVE

**Real-Time Cricket Match Centre, Broadcast Commentary & Fan Platform**

Follow real CricketData.org fixtures alongside an always-on simulated T20 match centre powered by WebSockets, PostgreSQL, Redis Pub/Sub, next-over predictions, moderated Fan Zone chat, and Gemini-enriched ball-by-ball commentary.

[Live Website](https://krikbuzz-mu-eight.vercel.app/) · [Matches](https://krikbuzz-mu-eight.vercel.app/matches) · [Demo Centre](https://krikbuzz-mu-eight.vercel.app/matches/demo) · [API Health](https://krikbuzz-api-t23j.onrender.com/api/health) · [Architecture](./ARCHITECTURE.md)

![Next.js](https://img.shields.io/badge/Next.js-16.5-000000?style=flat-square&logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React-19.3-111313?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-111313?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Drizzle_ORM-111313?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-ioredis-111313?style=flat-square&logo=redis&logoColor=white)
![Gemini](https://img.shields.io/badge/AI-Google_Gemini-111313?style=flat-square)

</div>

---

![Krikbuzz Live — Homepage with live CricketData.org fixtures](./docs/screenshots/krikbuzz-home.png)
*Live production screenshot of `/` showing the hero scoreboard, live ticker, stadium broadcast photography, real CricketData.org attribution, and active Test/T20 matches.*

---

## Product Screenshots

| Matches Directory (Real CricketData.org Fixtures) | Match Centre (Simulated Demo) |
| :---: | :---: |
| ![Krikbuzz Live Matches Directory with real CricketData.org fixtures](./docs/screenshots/krikbuzz-matches.png) | ![Krikbuzz Live Demo Centre scoreboard](./docs/screenshots/krikbuzz-demo-centre.png) |
| *97 real fixtures, format tiles, freshness badge, competition filters, and Demo Centre access (`/matches`).* | *Live scoreboard, Smart Catch-up, batters/bowler, and Fan Zone sidebar (`/matches/demo`).* |

| Ball-by-Ball Commentary (`AI` + `Live` Fallback) | Scorecard |
| :---: | :---: |
| ![Krikbuzz Live ball-by-ball commentary feed showing AI and Live badges](./docs/screenshots/krikbuzz-commentary.png) | ![Krikbuzz Live Scorecard derived from persisted deliveries](./docs/screenshots/krikbuzz-scorecard.png) |
| *Immediate deterministic `Live` commentary enriched in place with Gemini `AI` lines (`/matches/demo/commentary`).* | *Batting-position-ordered scorecard derived from persisted deliveries (`/matches/demo/scorecard`).* |

<div align="center">

![Krikbuzz Live mobile viewport Match Centre](./docs/screenshots/krikbuzz-mobile.png)
*Responsive mobile layout (`390×844`) with sticky scoreboard and bottom navigation (`/matches/demo`).*

</div>

---

## Overview

Cricket fans often face noisy, ad-heavy score sites—or demo apps that fake live data and silently fall apart when free-tier API quotas run out.

**Krikbuzz Live** is built for cricket fans and evaluators who want a calm, editorial, dark-first match centre that is honest about data sources:

- **Real Provider Data** synced conservatively from **CricketData.org** with explicit sync timestamps, freshness badges, and rolling 24-hour Redis quota pacing.
- **Independent Demo Match Centre** with continuous simulated T20 deliveries so real-time WebSocket streaming, predictions, Fan Zone chat, and AI commentary can always be experienced live.
- **Quota-Safe AI** using Google Gemini for contextual chat moderation, grounded **Ask the Match** Q&A, innings summaries, and batched ball-by-ball commentary enrichment—with immediate deterministic fallback so the scoreboard never stalls.

---

## Key Features

- **Matches Directory (`/matches`):** Real CricketData.org live, upcoming, and completed fixtures with format tiles (ODI, T20, Test), competition/series filters, search, pagination, country flags, and honest provider freshness status (`Synced`, `Stale snapshot`, or `Quota protected · Stale`).
- **Match Centre (`/matches/[matchId]`):** Broadcast-style scoreboard, over-by-over ball pills, **Smart Catch-up** (*While you were away*), current batters/bowler, **Match Pulse** momentum charts, and **Matchup Lab**.
- **Scorecard (`/matches/[matchId]/scorecard`):** Batting-position-ordered batting table, bowling figures, extras, run rate, and authoritative dismissal statuses derived from persisted deliveries (or cached provider scorecards where available).
- **Real-Time Ball-by-Ball Commentary (`/matches/[matchId]/commentary`):** Immediate deterministic `Live` commentary on every delivery, enriched asynchronously in batches with Gemini-generated `AI` lines—with zero duplicates and strict descending `seq` order.
- **Next-Over Predictions & Leaderboard (`/predictions`, `/leaderboard`):** Cycle-isolated run-bucket predictions (`0-5`, `6-10`, `11+`), automatic lock on the first legal ball of the over, exact/adjacent/miss scoring (`10 / 3 / 0`), and persistent leaderboards.
- **Moderated Fan Zone Chat (`/fan-zone`):** Authenticated, persistent match chat with Gemini contextual moderation (fail-closed), rate limiting (`5 msgs / 10s`), Redis Pub/Sub fan-out, and ephemeral reactions.
- **Ask the Match (`/ask`):** Grounded Q&A answering strictly from verified match state and deliveries, expandable **Why this answer?** evidence cards with clickable delivery links, refusal for unsupported questions, and optional voice input/read-aloud.
- **Auth, Profiles & Following (`/login`, `/signup`, `/profile`):** Bearer JWT authentication (`bcryptjs` + `jose`), server-side `fan`/`admin` RBAC, and persistent followed teams/competitions/players/matches (`user_follows`) with idempotent guest `localStorage` sync on login.
- **Themes & Accessibility:** Black monochrome dark theme and neutral minimal light theme, keyboard navigation, WCAG-oriented contrast, `tabular-nums` for statistics, and `prefers-reduced-motion` support.

---

## How the Product Works

Krikbuzz Live keeps data sources and AI provenance strictly transparent:

| Data Type | Identifier | Where Used | Behavior |
| :--- | :--- | :--- | :--- |
| **Real CricketData fixtures** | `source: "provider_live"` | `/`, `/matches`, `/matches/cricketdata_*` | Synced from CricketData.org and persisted in PostgreSQL. Never fabricated; shows real sync timestamp and freshness state. |
| **Simulated Demo Match** | `source: "simulated"` | `/matches/demo` | Generated continuously by `DemoMatchSimulator` (default 3s interval) with persistent cycles and monotonic `seq`. Explicitly marked as simulation. |
| **Immediate fallback commentary** | `commentary_status: "fallback"` (`Live`) | Demo Commentary | Deterministic line grounded strictly in delivery fields, persisted and broadcast immediately before Gemini responds. |
| **Gemini AI commentary** | `commentary_status: "ready"` (`AI`) | Demo Commentary | Generated in batches of 6 (`GEMINI_COMMENTARY_BATCH_SIZE=6`) and updated in place on the matching delivery `seq`. A late fallback can never overwrite AI commentary. |

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js `16.5.3` (App Router), React `19.3.1`, TypeScript `5.8.3`, Tailwind CSS `4.3.3`, shadcn/ui + Radix UI, TanStack Query, Zustand, GSAP, `lucide-react`, `country-flag-icons` |
| **Backend API** | Node.js `>=24`, Express `5.1.0`, TypeScript, Zod `3.25`, `jose` (JWT), `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `pino` |
| **Database** | PostgreSQL with Drizzle ORM `0.44` (`pg`), Drizzle Kit migrations `0000`–`0004` |
| **Realtime & Coordination** | WebSocket (`ws` `8.18`), Redis (`ioredis` `5.6`) Pub/Sub event bus, distributed simulator leader lock, atomic Lua quota scripts |
| **AI & External Data** | Google Gemini (`@google/genai`), CricketData.org (CricAPI v1) |
| **Infrastructure** | Vercel (Web frontend), Render (API + PostgreSQL + Redis), pnpm workspaces monorepo |
| **Testing & Quality** | Vitest `3.2`, Supertest, Testing Library (`jsdom`), ESLint `10` (`--max-warnings=0`), TypeScript strict mode, Prettier |

---

## Architecture Overview

```text
Browser ──► Next.js 16 (Vercel) ──► Express 5 + ws API (Render)
                                        ├── PostgreSQL (Drizzle ORM)
                                        ├── Redis (Pub/Sub, locks, rolling quota)
                                        ├── CricketData.org (paced adapter)
                                        └── Google Gemini API (batched & guarded)
```

For full component diagrams, sequence diagrams, database relationships, WebSocket replay-to-live state machine, and security controls, see **[ARCHITECTURE.md](./ARCHITECTURE.md)**.

---

## Getting Started

### Prerequisites
- **Node.js** `>= 24.0.0`
- **pnpm** `>= 9.0.0`
- **Docker** (for local PostgreSQL and Redis)

### Local Setup

```bash
# 1. Clone the repository
git clone https://github.com/CH-JASWANTH-KUMAR/krikbuzz.git
cd krikbuzz

# 2. Install workspace dependencies
pnpm install

# 3. Create local environment file (never commit .env)
cp .env.example .env

# 4. Start PostgreSQL and Redis
pnpm db:up
pnpm redis:up

# 5. Apply Drizzle migrations (0000–0004)
pnpm db:migrate

# 6. Start API (:4000) and Web (:3000)
pnpm dev
```

### Root Package Scripts

| Command | Purpose |
| :--- | :--- |
| `pnpm dev` | Starts local API and Next.js frontend concurrently |
| `pnpm db:up` / `pnpm db:down` / `pnpm db:status` | Manages local PostgreSQL Docker container |
| `pnpm db:migrate` | Applies database migrations (`0000`–`0004`) |
| `pnpm redis:up` / `pnpm redis:down` / `pnpm redis:health` | Manages local Redis container |
| `pnpm typecheck` | Runs TypeScript checks across all 4 workspace packages |
| `pnpm lint` | Runs ESLint (`--max-warnings=0`) across all packages |
| `pnpm test` | Runs Vitest suites across all packages |
| `pnpm build` | Builds shared, database, API, and Next.js production bundles |
| `pnpm check:env` | Checks presence of required env vars without printing secrets |

---

## Environment Variables

Configure values in `.env` locally, in **Render** for `@krikbuzz/api`, and in **Vercel** for `@krikbuzz/web`. Never commit real credentials.

### Backend (`apps/api`)

| Variable | Example / Default | Purpose |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Runtime environment (`development`, `test`, `production`) |
| `PORT` / `API_PORT` | `4000` | HTTP & WebSocket listen port (`PORT` fallback supported) |
| `DATABASE_URL` | `postgresql://user:pass@host:5432/db` | **Required in production.** PostgreSQL connection string |
| `REDIS_URL` | `redis://host:6379` | **Required in production.** Redis Pub/Sub & quota store |
| `CORS_ORIGIN` | `https://your-frontend.vercel.app` | Comma-separated allowed browser origins (no trailing slash) |
| `JWT_SECRET` | `<strong-random-secret>` | Signing key for Bearer JWT tokens |
| `APP_ENV` | `production` | Namespace prefix for Redis channels and quota keys |
| `SIMULATOR_ENABLED` | `false` | Enables continuous Demo Match Simulator on one instance |
| `SIMULATOR_INTERVAL_MS` | `3000` | Milliseconds between simulated deliveries |
| `GEMINI_API_KEY` | `<server-side-key>` | Google Gemini API key (server-side only) |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Configured Gemini model |
| `GEMINI_DAILY_LIMIT` | `500` | Shared daily Gemini request budget |
| `GEMINI_INTERACTIVE_RESERVE` | `150` | Budget reserved for moderation & Ask Match |
| `GEMINI_COMMENTARY_ENABLED` | `false` | Enables batched Gemini ball commentary |
| `GEMINI_COMMENTARY_BATCH_SIZE` | `6` | Deliveries processed per Gemini batch request |
| `CRICKET_API_KEY` | `<server-side-key>` | CricketData.org API key (server-side only) |
| `CRICKET_API_ENABLED` | `true` | Enables CricketData provider adapter |
| `CRICKET_API_POLLING_ENABLED` | `false` | Enables scheduled background polling (opt-in) |
| `CRICKET_API_DAILY_HARD_LIMIT` | `100` | Rolling 24h hard limit for CricketData hits |
| `CRICKET_API_RESERVE_HITS` | `20` | Safety reserve withheld from normal sync budget |

### Frontend (`apps/web`) — Build-Time Inlined

| Variable | Example | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `https://krikbuzz-api-t23j.onrender.com` | Bare REST API origin (no `/api`, no trailing slash) |
| `NEXT_PUBLIC_WS_URL` | `wss://krikbuzz-api-t23j.onrender.com` | Bare WebSocket origin (`wss://`, no trailing slash) |
| `NEXT_PUBLIC_DEMO_MODE` | `false` | Must be `false` to connect to the live API |
| `NEXT_PUBLIC_SITE_URL` | `https://krikbuzz-mu-eight.vercel.app` | Canonical site origin for metadata/SEO |

---

## Testing & Quality

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

For database integration tests, provide a **dedicated disposable test database** via `TEST_DATABASE_URL`—destructive test suites include a safety guard that refuses to run against the development database. Automated AI and CricketData tests use mocked provider responses and do not consume live API quota.

---

## Deployment

| Component | Platform | Notes |
| :--- | :--- | :--- |
| **Web Frontend** | Vercel | Builds `apps/web` with `NEXT_PUBLIC_*` variables inlined at build time. Redeploy after changing any `NEXT_PUBLIC_*` variable. |
| **API & WebSocket** | Render | Builds workspace deps (`pnpm --filter @krikbuzz/api... build`) and runs `pnpm --filter @krikbuzz/api start`. |
| **Database** | Render PostgreSQL | Migrations `0000`–`0004` tracked in Drizzle journal; `server.ts` does not auto-run migrations on startup. |
| **Redis** | Render Key Value / Redis | Shared across API instances for Pub/Sub, Gemini quota, CricketData pacing, and scheduler locking. |

Manual admin-only fixture sync (zero continuous polling required):
```bash
curl -X POST "https://krikbuzz-api-t23j.onrender.com/api/admin/cricket-data/sync" \
  -H "Authorization: Bearer <ADMIN_JWT>" \
  -H "Content-Type: application/json" \
  -d '{"mode":"all"}'
```

---

## Test Logins & Account Access

- **No pre-seeded public test credentials or shared admin accounts exist.**
- All public views (`/`, `/matches`, `/matches/demo`, scorecard, commentary, leaderboard, Ask Match) are accessible **without signing in**.
- To test authenticated features (predictions, Fan Zone chat, ephemeral reactions, persistent follows), register your own account at [`/signup`](https://krikbuzz-mu-eight.vercel.app/signup). Signup always assigns `role: "fan"`.
- No personal login, production admin account, database credential, or real user password is published in this repository.

---

## Feature Status Matrix

| Feature | Status | Notes |
| :--- | :--- | :--- |
| Live, upcoming & completed match directory (`/matches`) | Implemented | Real fixtures synced from CricketData.org (`source: "provider_live"`), persisted in PostgreSQL with freshness badge |
| CricketData quota pacing & single-leader scheduler | Implemented | Rolling 24h Redis Lua budget (`100` hard limit, `20` reserved, `80` usable), opt-in polling (`CRICKET_API_POLLING_ENABLED=false` default) |
| Continuous Demo Match Centre (`/matches/demo`) | Demo/simulated | Independent `DemoMatchSimulator` with fixed 11-player batting order, persistent cycles, monotonic `seq` |
| WebSocket live updates & reconnect replay | Implemented | `/ws?matchId=<id>&since=<seq>` with replay-to-live state machine, Redis Pub/Sub, backpressure protection |
| Scorecard (Demo Match) | Demo/simulated | Batting-position-ordered batting/bowling tables derived from persisted simulated deliveries |
| Provider full batting/bowling scorecard | Partially implemented | On-demand `/api/matches/:id/scorecard` implemented and cached; free CricAPI tier costs 10 hits per uncached fetch and may return partial rows |
| Ball-by-ball commentary (immediate fallback) | Implemented | Deterministic grounded `Live` line persisted & broadcast immediately on every delivery |
| Gemini batch commentary enrichment | Implemented | Enriches batches of 6 in place (`AI` badge); bounded by `GEMINI_DAILY_LIMIT` and `GEMINI_INTERACTIVE_RESERVE` |
| Next-over predictions & leaderboard | Implemented | Run buckets `0-5`, `6-10`, `11+`, over-start locking, exact/adjacent/miss scoring (`10 / 3 / 0`), cycle isolation |
| Moderated Fan Zone chat & ephemeral reactions | Implemented | Authenticated, persistent chat with fail-closed Gemini moderation (`5 msgs / 10s`), ephemeral reactions (`20 / 10s`) |
| Ask the Match (grounded Q&A + evidence) | Implemented | Grounded answers with expandable **Why this answer?** evidence links and refusal on unsupported questions |
| Auth, profiles & persistent follows (`user_follows`) | Implemented | Bearer JWT auth (`fan`/`admin` RBAC) and idempotent guest `localStorage` → PostgreSQL follow sync |
| Historical Cricsheet matchup lab | Partially implemented | Incremental parser/importer (`import-cricsheet.ts`) implemented; no raw Cricsheet dataset bundled in repo |
| Background Web Push notifications | Partially implemented | Subscription routes & client preferences exist; real background delivery requires server VAPID keys |

---

## AI Usage & Transparency

### Runtime AI (Google Gemini via `@google/genai`)
- **What Gemini generates:**
  1. Contextual chat moderation decisions (fail-closed — messages are rejected/held when Gemini is unavailable).
  2. Batched ball-by-ball commentary enrichment (`GEMINI_COMMENTARY_BATCH_SIZE=6`).
  3. Grounded **Ask the Match** answers when quota permits.
  4. Innings summary highlights on innings completion.
- **Data sent to Gemini:** Only structured, minimal delivery/match facts (`deliveryId`, `matchId`, `cycleNumber`, `seq`, `innings`, `over`, `ballInOver`, `isLegalDelivery`, `striker`, `bowler`, `runsBatter`, `runsExtras`, `totalRuns`, `extraType`, `isWicket`, `wicketType`, `dismissedBatter`) or the submitted chat text for moderation. **No passwords, JWTs, API keys, emails, or database URLs are sent.**
- **Deterministic fallback:** Every simulated delivery immediately receives a grounded deterministic `Live` commentary line (`commentary_status = "fallback"`) before Gemini is called. If Gemini is disabled, slow, times out, hits HTTP 429, or returns malformed output, the deterministic line remains intact.
- **Validation & safeguards:** `validatePartialBatchCommentaryResponse()` maps lines strictly by `seq`, rejects unknown/empty/duplicate sequence IDs, and prevents late fallback writes from overwriting `AI`-enriched rows. **Ask the Match** enforces numeric grounding (`validateNumericGrounding()`) so fabricated statistics are rejected.
- **Quota protection:** `RedisAiQuotaStore` enforces `GEMINI_DAILY_LIMIT` (`500`) and preserves `GEMINI_INTERACTIVE_RESERVE` (`150`) for moderation and Ask Match before background commentary.

### AI-Assisted Development
- This repository includes project-level AI engineering rules (`AGENTS.md`) and was developed with AI coding assistance for scaffolding, refactoring, test generation, and documentation review. All runtime features, architecture, and test results are verified directly against the repository source and test suites.

---

## Known Limitations

- **Hosting & free-tier availability:** Free/sleep-enabled hosting and free API quotas cannot guarantee uninterrupted 24/7 live updates.
- **CricketData.org free tier:** Capped at `100` hits/day (`80` usable after `20` reserved). Scores may lag real time by a few minutes, `bbbEnabled` ball-by-ball coverage is unavailable on many fixtures, and individual scorecards cost `10` hits per uncached fetch.
- **Gemini free-tier quota:** At 1 delivery every 3s (batch size 6), continuous Gemini commentary exceeds `500` requests/day unless quota-protected—remaining deliveries cleanly keep immediate deterministic commentary (`Live`).
- **Admin bootstrap:** Signup always assigns `role: "fan"`. The first administrator is promoted via a controlled, one-time database update.

---

## Contributing

1. Fork or branch from `main`.
2. Keep frontend (`apps/web`) and backend (`apps/api`) separated; share contracts via `@krikbuzz/shared`.
3. Validate external inputs with Zod and avoid `any` in TypeScript.
4. Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` before opening a pull request.
5. Never commit `.env`, API keys, tokens, or database dumps.

---

## License & Acknowledgements

No `LICENSE` file is currently present in this repository. All rights reserved by the repository owner unless a license is explicitly added.

- **Match data:** [CricketData.org](https://cricketdata.org/) (CricAPI v1)
- **AI capabilities:** Google Gemini via `@google/genai`
- **Icons & Flags:** Lucide icons and `country-flag-icons`
- **Historical analytics parser:** Designed for Cricsheet data format (ODC-By attribution preserved when imported offline; no raw archive is bundled)
