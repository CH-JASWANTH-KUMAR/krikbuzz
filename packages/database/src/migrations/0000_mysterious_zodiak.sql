CREATE TYPE "public"."ball_extra_type" AS ENUM('none', 'wide', 'no_ball', 'bye', 'leg_bye');--> statement-breakpoint
CREATE TYPE "public"."match_status" AS ENUM('upcoming', 'live', 'innings_break', 'completed');--> statement-breakpoint
CREATE TYPE "public"."moderation_status" AS ENUM('approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."prediction_bucket" AS ENUM('0-5', '6-10', '11+');--> statement-breakpoint
CREATE TYPE "public"."prediction_status" AS ENUM('pending', 'locked', 'settled');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('fan', 'admin');--> statement-breakpoint
CREATE TABLE "balls" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"match_id" text NOT NULL,
	"seq" integer NOT NULL,
	"innings_number" integer NOT NULL,
	"over_number" integer NOT NULL,
	"legal_ball_in_over" integer NOT NULL,
	"is_legal_delivery" boolean DEFAULT true NOT NULL,
	"batter_name" text NOT NULL,
	"bowler_name" text NOT NULL,
	"runs_batter" integer DEFAULT 0 NOT NULL,
	"runs_extras" integer DEFAULT 0 NOT NULL,
	"total_runs" integer DEFAULT 0 NOT NULL,
	"extra_type" "ball_extra_type" DEFAULT 'none' NOT NULL,
	"is_wicket" boolean DEFAULT false NOT NULL,
	"wicket_type" text,
	"dismissed_batter" text,
	"commentary" text,
	"commentary_status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"match_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"text" text NOT NULL,
	"moderation_status" "moderation_status" DEFAULT 'approved' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "innings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"match_id" text NOT NULL,
	"innings_number" integer NOT NULL,
	"batting_team_name" text NOT NULL,
	"batting_team_code" text NOT NULL,
	"bowling_team_name" text NOT NULL,
	"bowling_team_code" text NOT NULL,
	"runs" integer DEFAULT 0 NOT NULL,
	"wickets" integer DEFAULT 0 NOT NULL,
	"legal_balls" integer DEFAULT 0 NOT NULL,
	"extras_wides" integer DEFAULT 0 NOT NULL,
	"extras_no_balls" integer DEFAULT 0 NOT NULL,
	"extras_byes" integer DEFAULT 0 NOT NULL,
	"extras_leg_byes" integer DEFAULT 0 NOT NULL,
	"target" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "matches" (
	"id" text PRIMARY KEY NOT NULL,
	"series" text NOT NULL,
	"venue" text NOT NULL,
	"format" text DEFAULT 'T20' NOT NULL,
	"status" "match_status" DEFAULT 'live' NOT NULL,
	"team_a_name" text NOT NULL,
	"team_a_code" text NOT NULL,
	"team_b_name" text NOT NULL,
	"team_b_code" text NOT NULL,
	"toss_summary" text NOT NULL,
	"current_innings" integer DEFAULT 1 NOT NULL,
	"next_seq" integer DEFAULT 1 NOT NULL,
	"target" integer,
	"overs_per_innings" integer DEFAULT 20 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "predictions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"match_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"innings_number" integer NOT NULL,
	"over_number" integer NOT NULL,
	"bucket" "prediction_bucket" NOT NULL,
	"status" "prediction_status" DEFAULT 'pending' NOT NULL,
	"actual_runs" integer,
	"actual_bucket" "prediction_bucket",
	"points_awarded" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"settled_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "simulator_locks" (
	"match_id" text PRIMARY KEY NOT NULL,
	"holder_id" text NOT NULL,
	"locked_until" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"name" text NOT NULL,
	"role" "user_role" DEFAULT 'fan' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "balls" ADD CONSTRAINT "balls_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "innings" ADD CONSTRAINT "innings_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "predictions" ADD CONSTRAINT "predictions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulator_locks" ADD CONSTRAINT "simulator_locks_match_id_matches_id_fk" FOREIGN KEY ("match_id") REFERENCES "public"."matches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "balls_match_seq_unique_idx" ON "balls" USING btree ("match_id","seq");--> statement-breakpoint
CREATE INDEX "balls_match_innings_over_idx" ON "balls" USING btree ("match_id","innings_number","over_number");--> statement-breakpoint
CREATE INDEX "chat_messages_match_created_idx" ON "chat_messages" USING btree ("match_id","created_at");--> statement-breakpoint
CREATE INDEX "chat_messages_user_created_idx" ON "chat_messages" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "innings_match_number_unique_idx" ON "innings" USING btree ("match_id","innings_number");--> statement-breakpoint
CREATE UNIQUE INDEX "predictions_user_match_innings_over_unique_idx" ON "predictions" USING btree ("user_id","match_id","innings_number","over_number");--> statement-breakpoint
CREATE INDEX "predictions_match_innings_over_idx" ON "predictions" USING btree ("match_id","innings_number","over_number");--> statement-breakpoint
CREATE INDEX "predictions_match_user_idx" ON "predictions" USING btree ("match_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique_idx" ON "users" USING btree ("email");