# Project Structure — Krikbuzz Live

```text
Krickbuzz/
├── apps/
│   ├── web/                       @krikbuzz/web (Next.js App Router + Tailwind v4 + shadcn/ui)
│   │   ├── components.json        shadcn/ui config (+ @react-bits registry)
│   │   └── src/
│   │       ├── app/               App Router routes & global styles
│   │       ├── components/
│   │       │   ├── ui/            shadcn/ui primitives
│   │       │   ├── layout/        Shell, containers, footer
│   │       │   ├── navigation/    Navbar, match tabs, WS indicator
│   │       │   ├── match/         Hero, cards, status pills
│   │       │   ├── scoreboard/    Scores, batters/bowlers, over strip, tables
│   │       │   ├── commentary/    Ball-by-ball feed & filters
│   │       │   ├── predictions/   Prediction cards & lock countdown
│   │       │   ├── leaderboard/   Rankings table & user highlight
│   │       │   ├── fan-zone/      Real-time match chat
│   │       │   └── ask-match/     Grounded Gemini Q&A
│   │       ├── hooks/
│   │       ├── lib/
│   │       ├── providers/
│   │       └── styles/
│   └── api/                       @krikbuzz/api (Express 5 + ws + Drizzle + Gemini)
│       └── src/
│           ├── config/            env.ts (Zod validation)
│           ├── modules/
│           │   ├── auth/
│           │   ├── matches/
│           │   ├── simulator/
│           │   ├── predictions/
│           │   ├── leaderboard/
│           │   ├── chat/
│           │   └── ai/
│           ├── websocket/         ws server bootstrap
│           ├── middleware/        error-handler.ts
│           ├── utils/             logger.ts (pino with redaction)
│           ├── app.ts             Express app factory
│           ├── app.test.ts        Bootstrap smoke test
│           └── server.ts          HTTP + WS entry & graceful shutdown
├── packages/
│   ├── shared/                    @krikbuzz/shared (types, schemas, constants)
│   └── database/                  @krikbuzz/database (drizzle config, pool factory, schema dir)
├── .agents/
│   ├── skills/                    Active Antigravity skills
│   └── rules/
├── docs/
│   ├── product/                   Product brief, personas, journeys, Round 2 challenge spec
│   ├── design/                    Tokens, philosophy, React Bits strategy, asset licenses
│   ├── architecture/              System, DB schema, API contract, WS protocol, AI
│   ├── development/               Setup guide, resource inventory, project structure
│   └── testing/                   Test plan & contract acceptance criteria
├── tooling/
│   ├── reference-libraries/       Gitignored shallow/sparse clones
│   ├── design-assets/
│   │   ├── open-peeps/            Manual download instructions (CC0)
│   │   ├── 3dicons/               CC0 V1 source + 14 selected PNGs
│   │   ├── react-bits/
│   │   └── uiverse/
│   └── manifests/                 3dicons-selected.json
├── scripts/
│   ├── bootstrap-references.sh
│   ├── verify-setup.sh
│   └── check-env.sh
├── .github/workflows/
├── AGENTS.md
├── README.md
├── .gitignore
├── .env.example
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
└── prettier.config.mjs
```

> **Note on root folder name:** The project uses the opened workspace directory `/home/chjaswanthkumar/projects/Krickbuzz` directly (avoiding nested `krikbuzz-live/krikbuzz-live/`).
