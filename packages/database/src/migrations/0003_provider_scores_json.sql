-- Phase 8.3.1: Persist normalized provider score arrays on matches so real live/completed scores survive sync & API responses.
ALTER TABLE "matches" ADD COLUMN IF NOT EXISTS "scores_json" jsonb;
