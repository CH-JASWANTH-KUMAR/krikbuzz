-- End-to-end Web Push wicket notifications: persistent subscriptions & durable delivery deduplication.

CREATE TABLE IF NOT EXISTS "push_subscriptions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "match_id" text NOT NULL,
  "endpoint" text NOT NULL,
  "p256dh" text NOT NULL,
  "auth" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("match_id", "endpoint")
);

CREATE INDEX IF NOT EXISTS "push_subscriptions_user_match_idx"
  ON "push_subscriptions" ("user_id", "match_id");

CREATE INDEX IF NOT EXISTS "push_subscriptions_match_idx"
  ON "push_subscriptions" ("match_id");

CREATE TABLE IF NOT EXISTS "push_notification_deliveries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "subscription_id" uuid NOT NULL REFERENCES "push_subscriptions"("id") ON DELETE CASCADE,
  "match_id" text NOT NULL,
  "seq" integer NOT NULL,
  "status" text NOT NULL DEFAULT 'pending' CHECK ("status" IN ('pending', 'sent', 'failed', 'expired')),
  "attempts" integer NOT NULL DEFAULT 0,
  "last_status_code" integer,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("subscription_id", "match_id", "seq")
);

CREATE INDEX IF NOT EXISTS "push_notification_deliveries_match_seq_idx"
  ON "push_notification_deliveries" ("match_id", "seq");
