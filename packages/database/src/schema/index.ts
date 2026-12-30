import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["fan", "admin"]);
export const matchSourceEnum = pgEnum("match_source", ["simulated", "provider_live", "manual"]);
export const matchStatusEnum = pgEnum("match_status", [
  "upcoming",
  "live",
  "innings_break",
  "completed",
]);
export const predictionBucketEnum = pgEnum("prediction_bucket", ["0-5", "6-10", "11+"]);
export const predictionStatusEnum = pgEnum("prediction_status", ["pending", "locked", "settled"]);
export const ballExtraTypeEnum = pgEnum("ball_extra_type", [
  "none",
  "wide",
  "no_ball",
  "bye",
  "leg_bye",
]);
export const moderationStatusEnum = pgEnum("moderation_status", ["approved", "rejected"]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    role: userRoleEnum("role").notNull().default("fan"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("users_email_unique_idx").on(table.email)],
);

export const matches = pgTable(
  "matches",
  {
    id: text("id").primaryKey(),
    series: text("series").notNull(),
    venue: text("venue").notNull(),
    format: text("format").notNull().default("T20"),
    status: matchStatusEnum("status").notNull().default("live"),
    source: matchSourceEnum("source").notNull().default("simulated"),
    provider: text("provider"),
    externalMatchId: text("external_match_id"),
    seriesId: text("series_id"),
    statusText: text("status_text"),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    bbbEnabled: boolean("bbb_enabled").notNull().default(false),
    hasSquad: boolean("has_squad").notNull().default(false),
    scoresJson: jsonb("scores_json"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    teamAName: text("team_a_name").notNull(),
    teamACode: text("team_a_code").notNull(),
    teamBName: text("team_b_name").notNull(),
    teamBCode: text("team_b_code").notNull(),
    tossSummary: text("toss_summary").notNull(),
    currentInnings: integer("current_innings").notNull().default(1),
    cycleNumber: integer("cycle_number").notNull().default(1),
    nextSeq: integer("next_seq").notNull().default(1),
    target: integer("target"),
    oversPerInnings: integer("overs_per_innings").notNull().default(20),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("matches_provider_external_id_unique_idx").on(
      table.provider,
      table.externalMatchId,
    ),
    index("matches_source_status_idx").on(table.source, table.status),
  ],
);

export const innings = pgTable(
  "innings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    cycleNumber: integer("cycle_number").notNull().default(1),
    inningsNumber: integer("innings_number").notNull(),
    battingTeamName: text("batting_team_name").notNull(),
    battingTeamCode: text("batting_team_code").notNull(),
    bowlingTeamName: text("bowling_team_name").notNull(),
    bowlingTeamCode: text("bowling_team_code").notNull(),
    runs: integer("runs").notNull().default(0),
    wickets: integer("wickets").notNull().default(0),
    legalBalls: integer("legal_balls").notNull().default(0),
    extrasWides: integer("extras_wides").notNull().default(0),
    extrasNoBalls: integer("extras_no_balls").notNull().default(0),
    extrasByes: integer("extras_byes").notNull().default(0),
    extrasLegByes: integer("extras_leg_byes").notNull().default(0),
    target: integer("target"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("innings_match_cycle_number_unique_idx").on(
      table.matchId,
      table.cycleNumber,
      table.inningsNumber,
    ),
  ],
);

export const balls = pgTable(
  "balls",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    cycleNumber: integer("cycle_number").notNull().default(1),
    inningsNumber: integer("innings_number").notNull(),
    overNumber: integer("over_number").notNull(),
    legalBallInOver: integer("legal_ball_in_over").notNull(),
    isLegalDelivery: boolean("is_legal_delivery").notNull().default(true),
    batterName: text("batter_name").notNull(),
    bowlerName: text("bowler_name").notNull(),
    runsBatter: integer("runs_batter").notNull().default(0),
    runsExtras: integer("runs_extras").notNull().default(0),
    totalRuns: integer("total_runs").notNull().default(0),
    extraType: ballExtraTypeEnum("extra_type").notNull().default("none"),
    isWicket: boolean("is_wicket").notNull().default(false),
    wicketType: text("wicket_type"),
    dismissedBatter: text("dismissed_batter"),
    commentary: text("commentary"),
    commentaryStatus: text("commentary_status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("balls_match_seq_unique_idx").on(table.matchId, table.seq),
    index("balls_match_innings_over_idx").on(table.matchId, table.inningsNumber, table.overNumber),
    index("balls_match_cycle_innings_over_idx").on(
      table.matchId,
      table.cycleNumber,
      table.inningsNumber,
      table.overNumber,
    ),
  ],
);

export const predictions = pgTable(
  "predictions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cycleNumber: integer("cycle_number").notNull().default(1),
    inningsNumber: integer("innings_number").notNull(),
    overNumber: integer("over_number").notNull(),
    bucket: predictionBucketEnum("bucket").notNull(),
    status: predictionStatusEnum("status").notNull().default("pending"),
    actualRuns: integer("actual_runs"),
    actualBucket: predictionBucketEnum("actual_bucket"),
    pointsAwarded: integer("points_awarded"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    settledAt: timestamp("settled_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("predictions_user_match_cycle_innings_over_unique_idx").on(
      table.userId,
      table.matchId,
      table.cycleNumber,
      table.inningsNumber,
      table.overNumber,
    ),
    index("predictions_match_innings_over_idx").on(
      table.matchId,
      table.inningsNumber,
      table.overNumber,
    ),
    index("predictions_match_cycle_innings_over_idx").on(
      table.matchId,
      table.cycleNumber,
      table.inningsNumber,
      table.overNumber,
    ),
    index("predictions_match_user_idx").on(table.matchId, table.userId),
  ],
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    moderationStatus: moderationStatusEnum("moderation_status").notNull().default("approved"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("chat_messages_match_created_idx").on(table.matchId, table.createdAt),
    index("chat_messages_user_created_idx").on(table.userId, table.createdAt),
  ],
);

export const simulatorLocks = pgTable("simulator_locks", {
  matchId: text("match_id")
    .primaryKey()
    .references(() => matches.id, { onDelete: "cascade" }),
  holderId: text("holder_id").notNull(),
  lockedUntil: timestamp("locked_until", { withTimezone: true }).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const cricketProviderSnapshots = pgTable(
  "cricket_provider_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: text("provider").notNull(),
    cacheKey: text("cache_key").notNull(),
    endpoint: text("endpoint").notNull(),
    payloadJson: jsonb("payload_json").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [uniqueIndex("cricket_snapshots_cache_key_unique_idx").on(table.cacheKey)],
);

export const cricketApiQuota = pgTable(
  "cricket_api_quota",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    provider: text("provider").notNull(),
    quotaDate: text("quota_date").notNull(),
    hitsUsed: integer("hits_used").notNull().default(0),
    providerHitsToday: integer("provider_hits_today"),
    providerHitsLimit: integer("provider_hits_limit"),
    lastRequestAt: timestamp("last_request_at", { withTimezone: true }),
    lastError: text("last_error"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("cricket_quota_provider_date_unique_idx").on(table.provider, table.quotaDate)],
);

export const inningsSummaries = pgTable(
  "innings_summaries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    cycleNumber: integer("cycle_number").notNull().default(1),
    inningsNumber: integer("innings_number").notNull(),
    summary: text("summary").notNull(),
    highlightsJson: jsonb("highlights_json").notNull(),
    source: text("source").notNull().default("gemini"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("innings_summaries_match_cycle_innings_unique_idx").on(
      table.matchId,
      table.cycleNumber,
      table.inningsNumber,
    ),
  ],
);

export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    matchId: text("match_id").notNull(),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("push_subscriptions_match_endpoint_key").on(table.matchId, table.endpoint),
    index("push_subscriptions_user_match_idx").on(table.userId, table.matchId),
    index("push_subscriptions_match_idx").on(table.matchId),
  ],
);

export const pushNotificationDeliveries = pgTable(
  "push_notification_deliveries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    subscriptionId: uuid("subscription_id")
      .notNull()
      .references(() => pushSubscriptions.id, { onDelete: "cascade" }),
    matchId: text("match_id").notNull(),
    seq: integer("seq").notNull(),
    status: text("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    lastStatusCode: integer("last_status_code"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("push_notification_deliveries_sub_match_seq_key").on(
      table.subscriptionId,
      table.matchId,
      table.seq,
    ),
    index("push_notification_deliveries_match_seq_idx").on(table.matchId, table.seq),
  ],
);
