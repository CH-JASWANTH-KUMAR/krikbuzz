# Database Schema — Krikbuzz Live

Hosted on **PostgreSQL via Supabase**, managed through **Drizzle ORM** in `packages/database`.

> **Status:** Bootstrap/corrective phase only. No Drizzle tables or SQL migrations have been generated or run yet.

## Required Core Entities

| Entity / Table | Purpose | Required Constraints & Fields |
| --- | --- | --- |
| `users` | Accounts for fans & admins | `id`, `email` (unique), `password_hash`, `name`, `role` (`'fan' \| 'admin'`, default `'fan'`), `created_at` |
| `matches` | Match headers & live state | `id` (supports `'demo'`), `name`/teams, `format`, `status`, `current_innings`, `current_over`, `next_seq` / sequence counter, `created_at`, `updated_at` |
| `innings` | Per-innings aggregates | `id`, `match_id` (FK), `innings_number` (`1` or `2`), `batting_team`, `bowling_team`, `runs`, `wickets`, `legal_balls`, `extras`, `target`, unique `(match_id, innings_number)` |
| `balls` | Immutable persisted ball-by-ball ledger | `id`, `match_id` (FK), **`seq` (integer, NOT NULL, UNIQUE per `(match_id, seq)`)**, `innings_number`, `over_number`, `legal_ball_in_over`, `is_legal_delivery`, `batter_name`, `bowler_name`, `runs_batter`, `runs_extras`, `extra_type`, `is_wicket`, `wicket_type`, `dismissed_batter`, `commentary` (nullable — populated async by AI without blocking persistence/broadcast), `created_at` |
| `predictions` | Fan over-run predictions | `id`, `match_id` (FK), `user_id` (FK), `innings_number`, `over_number`, `bucket` (`'0-5' \| '6-10' \| '11+'`), `status` (`'pending' \| 'locked' \| 'settled'`), `points_awarded` (`0 \| 3 \| 10`), `created_at`, `settled_at`, **UNIQUE `(user_id, match_id, innings_number, over_number)`** |
| `chat_messages` | Persistent match Fan Zone messages | `id`, `match_id` (FK), `user_id` (FK), `text`, `moderation_status` (`'approved'`), `created_at` (index on `(match_id, created_at)` and `(user_id, created_at)` for 5/10s rate check) |

## Key Integrity Rules

1. **Sequence monotonicity:** Enforce `UNIQUE (match_id, seq)` at the database level so replay queries (`WHERE match_id = $1 AND seq > $2 ORDER BY seq ASC`) are exact and never reset when `demo` loops.
2. **Prediction uniqueness:** Enforce `UNIQUE (user_id, match_id, innings_number, over_number)` in PostgreSQL so concurrent requests cannot create duplicate predictions.
3. **Stats derivability:** Persist enough per-ball fields (`batter_name`, `bowler_name`, `runs_batter`, `runs_extras`, `is_legal_delivery`, `is_wicket`, `dismissed_batter`) to compute batting cards, bowling figures, legal overs, run rate, and grounded **Ask the Match** answers directly from stored data — never fabricated by an LLM.
4. **Leaderboard calculation:** Derive match leaderboards directly from settled `predictions` (`SUM(points_awarded)`, exact/adjacent counts) indexed by `(match_id, user_id)` — add a materialized table only if profiling requires it later.
5. **Moderation hygiene:** Rejected chat messages (HTTP `422`) must not be persisted into `chat_messages`.

## Migration Workflow

- Define schema modules under `packages/database/src/schema/`.
- Generate migrations with `pnpm --filter @krikbuzz/database db:generate`.
- Run migrations explicitly against a configured `DATABASE_URL` via `pnpm --filter @krikbuzz/database db:migrate`.
