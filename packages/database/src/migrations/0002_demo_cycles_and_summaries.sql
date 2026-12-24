-- Phase 8.0: Continuous demo match cycles (preserving historical deliveries and monotonic seq)
-- + G2 AI innings summaries table.

ALTER TABLE "matches" ADD COLUMN IF NOT EXISTS "cycle_number" integer NOT NULL DEFAULT 1;
ALTER TABLE "innings" ADD COLUMN IF NOT EXISTS "cycle_number" integer NOT NULL DEFAULT 1;
ALTER TABLE "balls" ADD COLUMN IF NOT EXISTS "cycle_number" integer NOT NULL DEFAULT 1;
ALTER TABLE "predictions" ADD COLUMN IF NOT EXISTS "cycle_number" integer NOT NULL DEFAULT 1;

-- Replace innings unique index to include cycle_number so historical cycles stay intact.
DROP INDEX IF EXISTS "innings_match_number_unique_idx";
CREATE UNIQUE INDEX IF NOT EXISTS "innings_match_cycle_number_unique_idx"
  ON "innings" ("match_id", "cycle_number", "innings_number");

-- Add cycle-scoped index for balls without changing UNIQUE(match_id, seq).
CREATE INDEX IF NOT EXISTS "balls_match_cycle_innings_over_idx"
  ON "balls" ("match_id", "cycle_number", "innings_number", "over_number");

-- Replace prediction unique index to isolate predictions across cycles.
DROP INDEX IF EXISTS "predictions_user_match_innings_over_unique_idx";
CREATE UNIQUE INDEX IF NOT EXISTS "predictions_user_match_cycle_innings_over_unique_idx"
  ON "predictions" ("user_id", "match_id", "cycle_number", "innings_number", "over_number");
CREATE INDEX IF NOT EXISTS "predictions_match_cycle_innings_over_idx"
  ON "predictions" ("match_id", "cycle_number", "innings_number", "over_number");

-- G2: Persisted AI innings summaries with three evidence-backed highlights.
CREATE TABLE IF NOT EXISTS "innings_summaries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "match_id" text NOT NULL REFERENCES "matches"("id") ON DELETE CASCADE,
  "cycle_number" integer NOT NULL DEFAULT 1,
  "innings_number" integer NOT NULL,
  "summary" text NOT NULL,
  "highlights_json" jsonb NOT NULL,
  "source" text NOT NULL DEFAULT 'gemini',
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "innings_summaries_match_cycle_innings_unique_idx"
  ON "innings_summaries" ("match_id", "cycle_number", "innings_number");
