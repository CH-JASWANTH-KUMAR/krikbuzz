DO $$ BEGIN
  CREATE TYPE "match_source" AS ENUM ('simulated', 'provider_live', 'manual');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "matches" ADD COLUMN IF NOT EXISTS "source" "match_source" NOT NULL DEFAULT 'simulated';
ALTER TABLE "matches" ADD COLUMN IF NOT EXISTS "provider" text;
ALTER TABLE "matches" ADD COLUMN IF NOT EXISTS "external_match_id" text;
ALTER TABLE "matches" ADD COLUMN IF NOT EXISTS "series_id" text;
ALTER TABLE "matches" ADD COLUMN IF NOT EXISTS "status_text" text;
ALTER TABLE "matches" ADD COLUMN IF NOT EXISTS "scheduled_at" timestamptz;
ALTER TABLE "matches" ADD COLUMN IF NOT EXISTS "bbb_enabled" boolean NOT NULL DEFAULT false;
ALTER TABLE "matches" ADD COLUMN IF NOT EXISTS "has_squad" boolean NOT NULL DEFAULT false;
ALTER TABLE "matches" ADD COLUMN IF NOT EXISTS "last_synced_at" timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS "matches_provider_external_id_unique_idx"
  ON "matches" ("provider", "external_match_id");
CREATE INDEX IF NOT EXISTS "matches_source_status_idx"
  ON "matches" ("source", "status");

CREATE TABLE IF NOT EXISTS "cricket_provider_snapshots" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "provider" text NOT NULL,
  "cache_key" text NOT NULL,
  "endpoint" text NOT NULL,
  "payload_json" jsonb NOT NULL,
  "fetched_at" timestamptz NOT NULL DEFAULT now(),
  "expires_at" timestamptz NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "cricket_snapshots_cache_key_unique_idx"
  ON "cricket_provider_snapshots" ("cache_key");

CREATE TABLE IF NOT EXISTS "cricket_api_quota" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "provider" text NOT NULL,
  "quota_date" text NOT NULL,
  "hits_used" integer NOT NULL DEFAULT 0,
  "provider_hits_today" integer,
  "provider_hits_limit" integer,
  "last_request_at" timestamptz,
  "last_error" text,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "cricket_quota_provider_date_unique_idx"
  ON "cricket_api_quota" ("provider", "quota_date");
