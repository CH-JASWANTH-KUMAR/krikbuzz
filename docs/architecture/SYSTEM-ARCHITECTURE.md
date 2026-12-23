# System Architecture — Krikbuzz Live

## High-Level Topology

```text
┌───────────────────────────┐
│   @krikbuzz/web           │
│   Next.js App Router      │
│   Tailwind v4 + shadcn/ui │
│   React Query + Zustand   │
│   GSAP (selective motion) │
└───────┬───────────┬───────┘
        │ REST/JSON │ WebSocket (ws)
        ▼           ▼
┌───────────────────────────┐      ┌──────────────────────────┐
│   @krikbuzz/api           │◄────►│   Redis (Optional)       │
│   Express 5 + Node.js     │      │   Cross-instance WS      │
│   ws server (/ws)         │      │   pub/sub fan-out        │
│   JWT (jose) + Zod        │      └──────────────────────────┘
│   Pino logging            │
└───────┬───────────┬───────┘
        │ Drizzle   │ @google/genai
        ▼           ▼
┌───────────────────┐ ┌────────────────────┐
│ PostgreSQL        │ │ Gemini API         │
│ (Supabase-hosted) │ │ (Ask Match AI)     │
└───────────────────┘ └────────────────────┘
```

## Workspace Boundaries

- **`apps/web` (`@krikbuzz/web`)** — Presentation, routing, client state, real-time WS hook, optimistic UX, accessibility. Never connects directly to PostgreSQL or Gemini.
- **`apps/api` (`@krikbuzz/api`)** — Authoritative source for auth (JWT), match state, ball simulator, predictions, leaderboard calculation, chat persistence/rate limits, WebSocket broadcasts, and Ask Match AI grounding.
- **`packages/shared` (`@krikbuzz/shared`)** — Shared Zod schemas, TypeScript types, API/WS contract constants.
- **`packages/database` (`@krikbuzz/database`)** — Drizzle ORM configuration, PostgreSQL schema, migrations, and relations.

## Optional Scaling Layer: Redis

`ioredis` is pre-installed in `@krikbuzz/api` as an **optional** scaling dependency.

- **Single-instance local dev:** Runs completely without `REDIS_URL`. In-memory room sets manage WebSocket fan-out.
- **Multi-instance production:** When `REDIS_URL` is configured, pub/sub distributes ball events, score updates, prediction settlements, leaderboard updates, and chat messages across all API instances.

## Security Boundaries

- All external inputs (env, HTTP body/params/query, WS messages) are validated with Zod.
- `helmet`, `cors` (restricted to `CORS_ORIGIN`), and `express-rate-limit` protect HTTP endpoints.
- `jose` manages signed JWTs; `bcryptjs` hashes passwords. Supabase is used purely as the PostgreSQL host — it does not replace `@krikbuzz/api` JWT auth.
- Pino log redaction strips `authorization`, `cookie`, `password`, and `token` fields.
