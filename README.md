# Krikbuzz Live

Production-quality, real-time cricket match centre with AI.

> **Status:** Environment & infrastructure bootstrap complete. Application implementation has not started yet.

## Monorepo Layout

```text
apps/
  web/       @krikbuzz/web      Next.js App Router, Tailwind CSS v4, shadcn/ui, GSAP
  api/       @krikbuzz/api      Express 5, WebSocket (ws), Zod, Drizzle, Gemini API
packages/
  shared/    @krikbuzz/shared   Shared Zod schemas, API/WS types, constants
  database/  @krikbuzz/database PostgreSQL via Drizzle ORM (Supabase-hosted)
.agents/
  skills/    Installed Antigravity AI agent skills
  rules/     Workspace agent rules
docs/
  product/   Product brief, personas, journeys
  design/    Design tokens, system, references, accessibility, asset licenses
  architecture/ System, DB, API contract, WebSocket protocol, AI architecture
  development/ Setup guide, resource inventory, project structure
  testing/   Test strategy (to be populated during implementation)
tooling/
  reference-libraries/ Shallow clones of reference repos (gitignored)
  design-assets/       Open Peeps, 3Dicons, curated references
  manifests/           Generated asset/reference manifests
scripts/
  bootstrap-references.sh  Idempotent clone/update of reference libraries
  verify-setup.sh          Full bootstrap verification
  check-env.sh             Presence check for required env vars (no secret leaks)
```

## Quick Start (Bootstrap Verification)

```bash
pnpm install
bash scripts/check-env.sh
bash scripts/verify-setup.sh
pnpm typecheck
pnpm lint
pnpm test
```

## Documentation Entry Points

- [AGENTS.md](./AGENTS.md) — permanent engineering & AI agent rules
- [docs/product/PRODUCT-BRIEF.md](./docs/product/PRODUCT-BRIEF.md)
- [docs/design/DESIGN-TOKENS.md](./docs/design/DESIGN-TOKENS.md) — Crickchamp-inspired navy/blue baseline
- [docs/design/DESIGN-REFERENCES.md](./docs/design/DESIGN-REFERENCES.md)
- [docs/architecture/API-CONTRACT.md](./docs/architecture/API-CONTRACT.md)
- [docs/architecture/WEBSOCKET-PROTOCOL.md](./docs/architecture/WEBSOCKET-PROTOCOL.md)
- [docs/development/DEVELOPMENT-SETUP.md](./docs/development/DEVELOPMENT-SETUP.md)
- [docs/development/RESOURCE-INVENTORY.md](./docs/development/RESOURCE-INVENTORY.md)
