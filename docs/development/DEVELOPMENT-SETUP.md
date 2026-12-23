# Development Setup — Krikbuzz Live

## Prerequisites

- **OS:** Linux (tested on Fedora 45)
- **Node.js:** `>= 24.0.0` (verified `v24.18.0`)
- **pnpm:** `>= 9.0.0`
- **Docker:** Running daemon for local PostgreSQL 16 (`krikbuzz-pg-test` on `127.0.0.1:54329`)
- **Git:** `2.x+`

## Daily Local Startup (Recommended)

```bash
# Single command: starts/verifies PostgreSQL, waits for readiness,
# applies non-destructive migrations if needed, and starts WEB + API logs cleanly.
pnpm dev
```

Verify all services are healthy in another terminal:

```bash
pnpm dev:ready
```

## Database Lifecycle Scripts

These scripts preserve your existing container, credentials, port (`54329`), and data — they never delete volumes or reset tables:

```bash
pnpm db:up       # Start existing krikbuzz-pg-test container & wait for pg_isready
pnpm db:status   # Check DATABASE_URL presence, container status, port, and readiness
pnpm db:migrate  # Apply Drizzle migrations non-destructively when needed
pnpm db:down     # Stop krikbuzz-pg-test cleanly (preserves all data)
```

If Docker or PostgreSQL is unavailable, `pnpm dev` and `pnpm db:up` exit immediately with an actionable error instead of silently falling back to in-memory storage.

## Bootstrap Commands

```bash
# 1. Install workspace dependencies
pnpm install

# 2. Copy environment template (never commit .env)
cp .env.example .env

# 3. Check environment variable presence (prints names/status only, never values)
bash scripts/check-env.sh
```

## Workspace Commands

```bash
pnpm dev           # Start PostgreSQL (if stopped), migrate if needed, launch WEB + API
pnpm dev:ready     # Check /api/health, /api/matches, demo balls, and web /
pnpm db:up         # Start local PostgreSQL container and wait for readiness
pnpm db:down       # Stop local PostgreSQL container (data preserved)
pnpm db:status     # Show local PostgreSQL status without printing secrets
pnpm db:migrate    # Run non-destructive Drizzle migrations
pnpm build         # Build all workspace packages
pnpm typecheck     # Type-check all workspace packages
pnpm lint          # Lint all workspace packages
pnpm test          # Run tests across all workspace packages
pnpm format        # Format repository with Prettier
pnpm format:check  # Verify formatting
```

## Environment Variables

See `.env.example` for the full separation of **private (server-only)** and **public (`NEXT_PUBLIC_*`)** variables:

- **Private:** `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `API_PORT`, `PORT`, `SIMULATOR_ENABLED`, `SIMULATOR_INTERVAL_MS`, `USE_IN_MEMORY_REPO`, `ALLOW_DEV_MODERATION_FALLBACK`, `REDIS_URL`
- **Public:** `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL`, `NEXT_PUBLIC_DEMO_MODE`

Never commit `.env`, `.env.local`, database credentials, or secrets.
