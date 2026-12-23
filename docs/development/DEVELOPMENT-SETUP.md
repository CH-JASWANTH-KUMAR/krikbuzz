# Development Setup — Krikbuzz Live

## Prerequisites

- **OS:** Linux (tested on Fedora 45)
- **Node.js:** `>= 24.0.0` (verified `v24.18.0`)
- **pnpm:** `>= 9.0.0` (verified `12.30.1` via `~/.local/bin/pnpm`; `11.25.0` also present via fnm)
- **Git:** `2.x+` (verified `2.55.0`)
- **IDE:** Google Antigravity

## Bootstrap Commands

```bash
# 1. Install workspace dependencies
pnpm install

# 2. Clone or safely update reference repositories (optional/local)
bash scripts/bootstrap-references.sh

# 3. Copy environment template (never commit .env)
cp .env.example .env

# 4. Check environment variable presence (prints names/status only, never values)
bash scripts/check-env.sh

# 5. Verify full bootstrap health
bash scripts/verify-setup.sh
```

## Workspace Commands

```bash
pnpm dev           # Start @krikbuzz/web and @krikbuzz/api together (when ready)
pnpm build         # Build all workspace packages
pnpm typecheck     # Type-check all workspace packages
pnpm lint          # Lint all workspace packages
pnpm test          # Run tests across all workspace packages
pnpm format        # Format repository with Prettier
pnpm format:check  # Verify formatting
```

## Environment Variables

See `.env.example`:

- `WEB_URL`, `API_PORT`, `API_URL`, `CORS_ORIGIN` — local URLs with sensible defaults
- `DATABASE_URL` — Supabase PostgreSQL connection string (required once DB features begin)
- `JWT_SECRET` — random secret ≥ 32 chars (required once auth begins)
- `GEMINI_API_KEY` — required once Ask Match begins
- `REDIS_URL` — optional (only needed for multi-instance WebSocket scaling)

## Antigravity Skills

Installed in `.agents/skills/`:
- `ui-ux-pro-max` (plus `banner-design`, `brand`, `design`, `design-system`, `slides`, `ui-styling`)
- `frontend-design`
- `gsap-core`, `gsap-timeline`, `gsap-react`, `gsap-utils`, `gsap-performance`, `gsap-scrolltrigger`, `gsap-frameworks`, `gsap-plugins`

Restart or open a fresh Antigravity session after bootstrap so all newly installed workspace skills are indexed cleanly.
