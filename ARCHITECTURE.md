# Krikbuzz Live — System Architecture

This document describes the implemented architecture of **Krikbuzz Live** based directly on the current monorepo source (`main` branch).

---

## A. System Overview

Krikbuzz Live is a pnpm monorepo with strict separation between the web client, backend API, shared contracts, and database layer:

| Workspace Package | Responsibility |
| :--- | :--- |
| `apps/web` (`@krikbuzz/web`) | Next.js 16 App Router UI, client caching (TanStack Query), WebSocket live match provider, theme & accessibility layer |
| `apps/api` (`@krikbuzz/api`) | Express 5 REST API, `ws` WebSocket hub, continuous demo simulator, CricketData adapter, Gemini AI services, Redis coordination |
| `packages/shared` (`@krikbuzz/shared`) | Shared Zod schemas, constants (`WS_EVENTS`), and wire contract types |
| `packages/database` (`@krikbuzz/database`) | Drizzle ORM PostgreSQL schema, client factory, and journaled SQL migrations (`0000`–`0004`) |

---

## B. Architecture Diagram

```mermaid
flowchart LR
    Browser["Browser (Desktop & Mobile)"]
    Web["Next.js 16 App (Vercel)"]
    API["Express 5 + ws API (Render)"]
    PG[("PostgreSQL (Drizzle ORM)")]
    Redis[("Redis (ioredis)")]
    CD["CricketData.org API (CricAPI v1)"]
    Gemini["Google Gemini API (@google/genai)"]

    Browser -->|"HTTPS (SSR / CSR)"| Web
    Browser -->|"REST (HTTPS + Bearer JWT)"| API
    Browser <-->|"WebSocket (wss:// /ws)"| API

    API -->|"Queries & persistence"| PG
    API <-->|"Pub/Sub, locks & atomic Lua quotas"| Redis
    API -->|"Quota-paced HTTP sync"| CD
    API -->|"Moderation, Ask Match, summaries, batch commentary"| Gemini
```

> Browser clients **never** call CricketData.org or Google Gemini directly. All external API keys remain strictly server-side inside `apps/api`.

---

## C. Frontend Architecture (`apps/web`)

### Routing (App Router)
- `/` — Editorial homepage (live highlights, **Your Matchday**, Catch-up cards, upcoming fixtures, **From the Boundary**)
- `/matches` — Public CricketData.org fixture directory with provider status banner, format tiles, competition filter, search, and pagination
- `/matches/[matchId]` — Match Centre overview (scoreboard, Smart Catch-up, Match Pulse, Matchup Lab)
  - `/scorecard`, `/commentary`, `/predictions`, `/leaderboard`, `/fan-zone`, `/ask`
- `/login`, `/signup` — Authentication screens
- `/profile` — User profile, followed teams/competitions, and notification preferences
- `/admin` — Admin-only diagnostics and operational controls

### State & Realtime Layer
- **`AuthProvider`:** Hydration-safe JWT session manager (`localStorage` key `krikbuzz_auth_session`). Sends `Authorization: Bearer <token>` on authenticated API calls.
- **`useFollows`:** Preserves guest preferences in `localStorage`; upon login, performs an idempotent `PUT /api/me/follows/sync` to merge into PostgreSQL and mirrors toggles to `POST`/`DELETE /api/me/follows`.
- **`apiClient` + TanStack Query:** Fetches REST resources from `NEXT_PUBLIC_API_URL` (bare origin, no `/api` suffix).
- **`useLiveMatch` + `LiveMatchProvider`:** Opens a single `/ws?matchId=<id>&since=<seq>` connection with jittered exponential backoff (`computeReconnectDelayMs`), monotonic ball sequence filtering (`shouldAcceptBallSequence`), and in-place commentary updates that never downgrade Gemini `AI` entries with late fallback frames.

---

## D. Backend Architecture (`apps/api`)

### Domain Modules (`apps/api/src/modules/`)
- `auth` — `bcryptjs` password hashing, `jose` JWT signing/verification, `createRequireAuth`, `requireRole("admin")`
- `matches` — Scoring rules (`deriveInningsScore`, `isInningsComplete`, `deriveInningsSummaryFacts`)
- `simulator` — `DemoMatchSimulator` with fixed 11-player batting order (`batting-state.ts`), persistent cycles, distributed lock, and async batch commentary queue
- `ai` — `GeminiAiProvider`, `UnavailableAiProvider`, `AiQuotaManager`, `RedisAiQuotaStore`, grounded `Ask Match` context builder, batch commentary validators
- `cricket-data` — `CricketDataOrgProvider`, `CricketDataCacheService`, `CricketDataQuotaService`, `RedisCricketQuotaStore`, `CricketDataSyncService`, `CricketDataService`, `CricketDataScheduler`
- `chat` — Contextual moderation pipeline, `ChatRateLimiter` (`5 msgs / 10s`), ephemeral reactions (`20 / 10s`)
- `predictions` & `leaderboard` — Cycle-scoped prediction creation, over-start locking, exact/adjacent/miss settlement (`10 / 3 / 0`)
- `follows` — `PostgresUserFollowsStore` / `InMemoryUserFollowsStore`
- `notifications` — Web Push subscription service (`WicketPushService`)
- `analytics` — Offline historical Cricsheet matchup store (`HistoricalMatchupStore`)
- `realtime` — `LocalEventBus`, `RedisEventBus`, Zod-validated `RealtimeEnvelope`

### Repository Pattern (`apps/api/src/repositories/`)
All persistence flows through the `KrikbuzzRepository` interface with two implementations:
- `DrizzleRepository` (`postgres.ts`) — Production PostgreSQL implementation (never silently falls back to memory)
- `InMemoryRepository` (`memory.ts`) — Fast deterministic store for isolated unit tests and explicit opt-in dev mode

---

## E. Data Model & Database Architecture (`packages/database`)

PostgreSQL schema managed via Drizzle ORM and 5 journaled migrations (`packages/database/src/migrations/meta/_journal.json`):

| Migration | Purpose |
| :--- | :--- |
| `0000_mysterious_zodiak.sql` | Core tables: `users`, `matches`, `innings`, `balls`, `predictions`, `chat_messages`, `simulator_locks` |
| `0001_cricket_data_provider.sql` | Provider columns on `matches` + `cricket_provider_snapshots`, `cricket_api_quota` |
| `0002_demo_cycles_and_summaries.sql` | `cycle_number` scoping, updated unique indexes, `innings_summaries` |
| `0003_provider_scores_json.sql` | `matches.scores_json` for normalized aggregate provider scores |
| `0004_user_follows.sql` | `user_follows` table with `kind` check constraint and `UNIQUE(user_id, kind, entity_id)` |
| `0005_push_subscriptions.sql` | `push_subscriptions` (`UNIQUE(match_id, endpoint)`) and `push_notification_deliveries` (`UNIQUE(subscription_id, match_id, seq)`) for durable Web Push |

```mermaid
erDiagram
    users {
        uuid id PK
        text email UK
        text password_hash
        text name
        user_role role
        timestamptz created_at
    }
    matches {
        text id PK
        match_source source
        text provider
        text external_match_id
        text series
        text format
        match_status status
        integer cycle_number
        integer current_innings
        integer next_seq
        jsonb scores_json
    }
    innings {
        uuid id PK
        text match_id FK
        integer cycle_number
        integer innings_number
        integer runs
        integer wickets
        integer legal_balls
    }
    balls {
        uuid id PK
        text match_id FK
        integer seq
        integer cycle_number
        integer innings_number
        integer over_number
        integer legal_ball_in_over
        text commentary
        text commentary_status
    }
    predictions {
        uuid id PK
        text match_id FK
        uuid user_id FK
        integer cycle_number
        integer innings_number
        integer over_number
        prediction_bucket bucket
        prediction_status status
        integer points_awarded
    }
    chat_messages {
        uuid id PK
        text match_id FK
        uuid user_id FK
        text text
        moderation_status moderation_status
        timestamptz created_at
    }
    innings_summaries {
        uuid id PK
        text match_id FK
        integer cycle_number
        integer innings_number
        text summary
        jsonb highlights_json
        text source
    }
    simulator_locks {
        text match_id PK, FK
        text holder_id
        timestamptz locked_until
    }
    user_follows {
        uuid id PK
        uuid user_id FK
        text kind
        text entity_id
        text label
        timestamptz created_at
    }
    cricket_provider_snapshots {
        uuid id PK
        text provider
        text cache_key UK
        text endpoint
        jsonb payload_json
        timestamptz expires_at
    }
    cricket_api_quota {
        uuid id PK
        text provider
        text quota_date
        integer hits_used
        integer provider_hits_today
        integer provider_hits_limit
    }

    users ||--o{ predictions : places
    users ||--o{ chat_messages : posts
    users ||--o{ user_follows : saves
    matches ||--o{ innings : contains
    matches ||--o{ balls : records
    matches ||--o{ predictions : scopes
    matches ||--o{ chat_messages : hosts
    matches ||--o{ innings_summaries : summarizes
    matches ||--o| simulator_locks : locks
```

Key unique constraints & indexes:
- `users`: `users_email_unique_idx` (`UNIQUE(email)`)
- `matches`: `matches_provider_external_id_unique_idx` (`UNIQUE(provider, external_match_id)`), `matches_source_status_idx` (`source, status`)
- `innings`: `innings_match_cycle_number_unique_idx` (`UNIQUE(match_id, cycle_number, innings_number)`)
- `balls`: `balls_match_seq_unique_idx` (`UNIQUE(match_id, seq)`), `balls_match_innings_over_idx`, `balls_match_cycle_innings_over_idx`
- `predictions`: `predictions_user_match_cycle_innings_over_unique_idx` (`UNIQUE(user_id, match_id, cycle_number, innings_number, over_number)`), `predictions_match_cycle_innings_over_idx`
- `chat_messages`: `chat_messages_match_created_idx`, `chat_messages_user_created_idx`
- `innings_summaries`: `innings_summaries_match_cycle_innings_unique_idx` (`UNIQUE(match_id, cycle_number, innings_number)`)
- `user_follows`: `UNIQUE(user_id, kind, entity_id)`, `user_follows_user_id_idx`, `CHECK (kind IN ('team','player','competition','match'))`
- `cricket_provider_snapshots`: `cricket_snapshots_cache_key_unique_idx` (`UNIQUE(cache_key)`)
- `cricket_api_quota`: `cricket_quota_provider_date_unique_idx` (`UNIQUE(provider, quota_date)`)

---

## F. Realtime Architecture

### WebSocket Hub (`apps/api/src/websocket/hub.ts`)
Endpoint: `/ws?matchId=<id>&since=<seq>`

Per-socket **replay-to-live state machine** ensures zero gaps and zero duplicates on reconnect:
1. Register socket in `BUFFERING` state *before* querying PostgreSQL.
2. Load persisted balls where `seq > since` ordered by `seq ASC`.
3. Send replay events sequentially while advancing `lastSentSeq`.
4. Drain live buffered events strictly with `seq > lastSentSeq`.
5. Transition socket to `LIVE` state for direct ordered forwarding.

### Backpressure & Multi-Instance Fan-Out
- Single JSON serialization per broadcast payload across subscribers.
- Configurable `bufferedAmount` warning (`256 KB`) and hard-limit disconnect (`1 MB`) to isolate slow consumers without stalling healthy clients.
- 30s heartbeat ping/pong.
- When `REDIS_URL` is configured, `RedisEventBus` distributes Zod-validated `RealtimeEnvelope` messages across API instances via `krikbuzz:<env>:match:<matchId>:events`.
- Distributed `simulator_locks` table ensures only one instance emits simulated deliveries at a time.

---

## G. AI Commentary Architecture

Every simulated delivery receives immediate visible commentary without blocking the ball feed:

```mermaid
sequenceDiagram
    participant Sim as DemoMatchSimulator
    participant DB as PostgreSQL (balls)
    participant Hub as WebSocket Hub + Redis
    participant UI as Next.js Client
    participant QM as RedisAiQuotaStore
    participant AI as Gemini API

    Sim->>DB: INSERT ball (match_id, seq)
    Sim->>Hub: broadcastBall(ball)
    Hub->>UI: ball event (score updates immediately)
    Sim->>DB: UPDATE commentary_status='fallback' (if NULL/pending/failed)
    Sim->>Hub: broadcast commentary (source='deterministic_fallback', isProvisional=true)
    Hub->>UI: Display entry immediately ("Live")
    Sim->>Sim: Enqueue delivery (bounded batch size = 6)
    Note over Sim,AI: Flush at batch size, innings completion, or stop()
    Sim->>QM: tryReserve("commentary") [atomic Lua]
    QM-->>Sim: allowed / blocked (preserves interactive reserve)
    Sim->>AI: generateBallCommentaryBatch(deliveries)
    AI-->>Sim: JSON array [{seq, commentary}]
    Sim->>Sim: validatePartialBatchCommentaryResponse()
    Sim->>DB: UPDATE commentary_status='ready' WHERE commentary_status <> 'ready'
    Sim->>Hub: broadcast commentary (source='gemini', isProvisional=false)
    Hub->>UI: Update existing row in place ("AI", zero duplicates)
```

Monotonic status guards prevent corruption:
- `fallback` can only write when `commentary IS NULL OR commentary_status IN ('pending', 'failed')` — never downgrades Gemini `ready` rows.
- `ready` (Gemini) enriches `pending`, `failed`, or `fallback` rows in place by `(match_id, seq)`.
- Partial responses update only valid unique entries; invalid, duplicated, or missing items retain their deterministic fallback.

---

## H. CricketData.org Integration & Quota Pacing

```mermaid
sequenceDiagram
    participant Admin as Admin / Scheduler
    participant Svc as CricketDataService
    participant Prov as CricketDataOrgProvider
    participant RQ as RedisCricketQuotaStore
    participant CD as CricketData.org API
    participant DB as PostgreSQL (matches)

    Admin->>Svc: syncCurrentMatches() / syncUpcomingMatches()
    loop Each page (1..maxPages)
        Svc->>Prov: fetchPagedMatches(offset)
        Prov->>RQ: await tryReserve(1) [rolling 24h Lua script]
        alt Reserve denied or backoff active
            RQ-->>Prov: { allowed: false }
            Note over Prov,CD: Abort BEFORE HTTP fetch (0 unreserved hits)
        else Reserved atomically
            RQ-->>Prov: { allowed: true }
            Prov->>CD: GET /currentMatches?offset=... (apikey server-side)
            CD-->>Prov: { data, info: { hitsToday, hitsLimit, totalRows } }
            Prov->>RQ: recordSuccess(info) [reconcile hitsToday/hitsLimit]
        end
    end
    Svc->>DB: Upsert matches by (provider, external_match_id)
```

- **Rolling 24h budget:** Redis sorted set (`hits_zset`) pruned atomically inside Lua (`ZREMRANGEBYSCORE`), never assuming a provider timezone reset.
- **Safety reserve:** `CRICKET_API_DAILY_HARD_LIMIT=100`, `CRICKET_API_RESERVE_HITS=20` → `80` usable hits.
- **Single-leader adaptive scheduler:** `CricketDataScheduler` acquires a Redis `SET ... NX PX` lease before polling and recalculates its next `setTimeout` delay via `computePacedIntervalMs()` as remaining budget drops.
- **Manual sync:** `POST /api/admin/cricket-data/sync` (`live | upcoming | all`) requires an admin JWT and uses the exact same Redis quota reservation path.
- **Polling default:** `CRICKET_API_POLLING_ENABLED` defaults to `"false"` (opt-in only).

---

## I. Live Match Update Flow

```mermaid
sequenceDiagram
    participant Client as Browser
    participant API as Express API
    participant DB as PostgreSQL
    participant WS as WebSocket Hub
    participant Bus as RedisEventBus

    Client->>API: GET /api/matches & GET /api/matches/:id/balls?since=0
    API->>DB: Query matches & ordered balls
    DB-->>Client: Initial snapshot (last seq = N)
    Client->>WS: Connect wss://<api>/ws?matchId=demo&since=N
    WS->>DB: Replay balls where seq > N
    DB-->>WS: Missed balls (if any)
    WS-->>Client: Ordered replay + transition to LIVE
    API->>Bus: Publish new ball event (seq = N+1)
    Bus-->>WS: Deliver to all API instances
    WS-->>Client: Live ball frame (seq = N+1)
```

---

## J. Security & Reliability Controls

- **Authentication & RBAC:** Password hashing via `bcryptjs`; stateless Bearer JWT via `jose`; server-side `requireAuth` and `requireRole("admin")`. Signup strictly assigns `role: "fan"`, ignoring any client-supplied role.
- **Validation:** Zod validates environment variables, HTTP bodies/params/queries, and distributed Redis event envelopes.
- **HTTP hardening:** `helmet()`, explicit `CORS_ORIGIN` allowlist, and `express-rate-limit` (`120 req / 60s` global baseline), plus dedicated chat (`5 / 10s`) and reaction (`20 / 10s`) rate limiters.
- **Fail-closed AI moderation:** Chat messages are not persisted or approved when Gemini moderation is unavailable.
- **Secret isolation:** `CRICKET_API_KEY`, `GEMINI_API_KEY`, `DATABASE_URL`, `REDIS_URL`, and `JWT_SECRET` are strictly server-side; provider errors redact API keys via `redactSecret()`.
- **Test DB safety:** Destructive PostgreSQL integration tests refuse to run against the development database.

---

## K. Architecture Trade-offs

| Area | Decision Made | Why Chosen | Advantages | Limitations |
| :--- | :--- | :--- | :--- | :--- |
| **Persistence** | PostgreSQL via Drizzle ORM (never silent in-memory fallback in prod) | Durable match history, monotonic `seq`, predictions, chat, and follows | Survives restarts; strong relational constraints & unique indexes | Requires managed DB provisioning and journaled migrations |
| **Coordination & Quotas** | Redis (`ioredis`) with atomic Lua scripts | Shared Pub/Sub, Gemini budget, CricketData rolling 24h budget, and scheduler lease | Prevents multi-instance race conditions and quota overruns | Adds Redis as a required production dependency |
| **Live Updates** | WebSockets (`ws`) with `since=<seq>` replay instead of HTTP polling | Low-latency ordered delivery fan-out | Single persistent connection per viewer; zero gaps on reconnect | Needs backpressure guards and sticky/PubSub routing at scale |
| **AI Commentary** | Immediate deterministic `fallback` + async batched Gemini enrichment (`size=6`) | Keep live scoreboard responsive and conserve 500/day free-tier quota | Every ball gets instant commentary; 6× lower API call volume | Not every ball gets Gemini text under continuous high-rate simulation |
| **Hosting Tier** | Vercel (Web) + Render (API/PG/Redis) | Fast deployment, simple HTTPS/WSS, managed data stores | Low operational overhead | Free/sleep-enabled tiers cannot guarantee 24/7 uninterrupted uptime |
| **Match Data Sources** | Real CricketData.org fixtures + independent simulated Demo Centre | Honest real data without fragile scraping or empty demos | Clear source separation; live demo works even if external quota hits 0 | Free CricAPI tier (100 hits/day) lags real time and limits `bbbEnabled`/scorecards |

---

## L. Required API Endpoints & Contracts (Exact Preservation)

All HTTP routes verified directly against [apps/api/src/app.ts](./apps/api/src/app.ts) and [docs/architecture/API-CONTRACT.md](./docs/architecture/API-CONTRACT.md):

| Method | Exact Path | Auth / Role | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Liveness probe (`{ "status": "ok" }`) |
| `GET` | `/api/ready` | Public | Readiness check (DB / Redis / realtime status) |
| `POST` | `/api/auth/signup` | Public | Register fan account (`{ email, password, name }` → `{ token, user }`) |
| `POST` | `/api/auth/login` | Public | Sign in (`{ email, password }` → `{ token, user }`) |
| `GET` | `/api/matches` | Public | List persisted matches (`provider_live` + `simulated`) with filters & provider status |
| `GET` | `/api/matches/:id` | Public | Single match detail & capabilities |
| `GET` | `/api/matches/:id/balls?since=<seq>` | Public | Persisted deliveries with `seq > since` in ascending order (`{ balls }`) |
| `GET` | `/api/matches/:id/catch-up` | Public | Smart Catch-up summary since a prior sequence number |
| `GET` | `/api/matches/:id/scorecard` | Public | Cached/on-demand provider scorecard (`10` hits uncached) |
| `GET` | `/api/matches/:id/summaries` | Public | Persisted AI/deterministic innings summaries |
| `GET` | `/api/matches/:id/predictions/me` | Bearer (`fan`/`admin`) | Authenticated user's predictions for a match |
| `POST` | `/api/matches/:id/predictions` | Bearer (`fan`/`admin`) | Submit prediction (`{ innings, over, bucket }`: `0-5`, `6-10`, `11+`) |
| `GET` | `/api/matches/:id/leaderboard` | Public | Scored predictions leaderboard |
| `GET` | `/api/matches/:id/chat` | Public | Persisted match chat history |
| `POST` | `/api/matches/:id/chat` | Bearer (`fan`/`admin`) | Submit moderated chat message (`{ text }`, `5 msgs / 10s`) |
| `POST` | `/api/matches/:id/reactions` | Bearer (`fan`/`admin`) | Broadcast ephemeral Fan Zone reaction (`20 / 10s`, not persisted) |
| `POST` | `/api/matches/:id/ask` | Public | Grounded **Ask the Match** Q&A (`{ question }` → `{ answer, source, grounded, evidence }`) |
| `POST` | `/api/matches/:id/simulate` | Bearer (`admin`) | Admin-only controlled delivery simulation |
| `GET` | `/api/cricket-data/status` | Public | CricketData quota, backoff, and last-sync diagnostics |
| `GET` | `/api/cricket-data/coverage` | Public | Competition and format coverage report |
| `GET` | `/api/admin/ai/status` | Bearer (`admin`) | Shared Gemini quota and circuit-breaker diagnostics |
| `POST` | `/api/admin/cricket-data/sync` | Bearer (`admin`) | Manual quota-guarded sync (`mode: "live" \| "upcoming" \| "all"`) |
| `GET` | `/api/push/status` | Bearer (`fan`/`admin`) | Push notification configuration status |
| `POST` | `/api/push/subscribe` | Bearer (`fan`/`admin`) | Register Web Push subscription |
| `DELETE` | `/api/push/unsubscribe` | Bearer (`fan`/`admin`) | Remove Web Push subscription |
| `GET` | `/api/me/follows` | Bearer (`fan`/`admin`) | List authenticated user's followed teams/players/competitions/matches |
| `POST` | `/api/me/follows` | Bearer (`fan`/`admin`) | Add a follow preference |
| `DELETE` | `/api/me/follows` | Bearer (`fan`/`admin`) | Remove a follow preference |
| `PUT` | `/api/me/follows/sync` | Bearer (`fan`/`admin`) | Idempotent guest `localStorage` → PostgreSQL follow merge |

**WebSocket Endpoint:** `GET /ws?matchId=<id>&since=<seq>` (events: `ball`, `commentary`, `chat`, `chat.reaction`, `prediction.lock`, `leaderboard`, `match.state`, `match.snapshot`, `error`).

**Tool / MCP Note:** The runtime Krikbuzz Live application does **not** expose any MCP server or external tool registry.

---

## M. Deployment & Operations

- **Frontend (Vercel):** Static/hybrid Next.js 16 build with `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL` (`wss://`), `NEXT_PUBLIC_DEMO_MODE=false`, and `NEXT_PUBLIC_SITE_URL` baked at build time.
- **API (Render):** Built via `pnpm --filter @krikbuzz/api... build` and started via `pnpm --filter @krikbuzz/api start`. Binds to `process.env.PORT` (fallback `API_PORT` / `4000`). Startup verifies PostgreSQL connectivity and ensures the demo match row exists—it does **not** run migrations on boot.
- **Observability endpoints:**
  - `GET /api/health` — liveness check (`{ "status": "ok" }`)
  - `GET /api/cricket-data/status` — provider quota, sync diagnostics, and backoff state
  - `GET /api/cricket-data/coverage` — competition/format summary of persisted fixtures
- **Operational constraints:** On free/sleep-enabled hosting and free API tiers (100 hits/day CricketData, 500 req/day Gemini), continuous 24/7 uninterrupted live updates are not guaranteed.
