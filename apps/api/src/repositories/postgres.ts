import {
  and,
  asc,
  balls,
  chatMessages,
  desc,
  eq,
  gt,
  innings,
  inningsSummaries,
  matches,
  predictions,
  simulatorLocks,
  sql,
  users,
  type DatabaseClient,
} from "@krikbuzz/database";
import type {
  NormalizedMatchSummary,
  NormalizedScoreLine,
} from "../modules/cricket-data/models/normalized-cricket-data.js";
import {
  classifyRunBucket,
  computeNextBallCoordinates,
  scorePredictionBucket,
  type DeliveryInput,
  type PersistedBall,
} from "../modules/matches/scoring.js";
import { DuplicateError, NotFoundError } from "./memory.js";
import type {
  ChatRecord,
  InningsSummaryRecord,
  KrikbuzzRepository,
  LeaderboardRow,
  MatchRecord,
  PredictionRecord,
  UserRecord,
} from "./types.js";

function isPgUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const maybeErr = err as { code?: unknown; cause?: { code?: unknown } };
  return maybeErr.code === "23505" || maybeErr.cause?.code === "23505";
}

function mapBallRow(row: typeof balls.$inferSelect): PersistedBall {
  return {
    id: row.id,
    matchId: row.matchId,
    seq: row.seq,
    cycleNumber: row.cycleNumber,
    inningsNumber: row.inningsNumber,
    overNumber: row.overNumber,
    legalBallInOver: row.legalBallInOver,
    isLegalDelivery: row.isLegalDelivery,
    batterName: row.batterName,
    bowlerName: row.bowlerName,
    runsBatter: row.runsBatter,
    runsExtras: row.runsExtras,
    totalRuns: row.totalRuns,
    extraType: row.extraType,
    isWicket: row.isWicket,
    wicketType: row.wicketType,
    dismissedBatter: row.dismissedBatter,
    commentary: row.commentary,
    commentaryStatus: row.commentaryStatus,
    createdAt: row.createdAt,
  };
}

function mapPredictionRow(row: typeof predictions.$inferSelect): PredictionRecord {
  return {
    id: row.id,
    matchId: row.matchId,
    userId: row.userId,
    cycleNumber: row.cycleNumber,
    inningsNumber: row.inningsNumber,
    overNumber: row.overNumber,
    bucket: row.bucket,
    status: row.status,
    actualRuns: row.actualRuns,
    actualBucket: row.actualBucket,
    pointsAwarded: row.pointsAwarded,
    createdAt: row.createdAt,
    settledAt: row.settledAt,
  };
}

function parseScoresJson(raw: unknown): NormalizedScoreLine[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    .map((item, idx) => ({
      inningsLabel: typeof item.inningsLabel === "string" ? item.inningsLabel : `Innings ${idx + 1}`,
      inningsNumber: typeof item.inningsNumber === "number" ? item.inningsNumber : idx + 1,
      runs: typeof item.runs === "number" ? item.runs : 0,
      wickets: typeof item.wickets === "number" ? item.wickets : 0,
      overs: typeof item.overs === "number" ? item.overs : 0,
    }));
}

function mapMatchRow(row: typeof matches.$inferSelect): MatchRecord {
  const { scoresJson, ...rest } = row;
  return {
    ...rest,
    scores: parseScoresJson(scoresJson),
  };
}

export class DrizzleRepository implements KrikbuzzRepository {
  private readonly db: DatabaseClient["db"];
  private readonly pool: DatabaseClient["pool"];

  constructor(client: DatabaseClient) {
    this.db = client.db;
    this.pool = client.pool;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    const [row] = await this.db.select().from(users).where(eq(users.email, normalized)).limit(1);
    return row ?? null;
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    const [row] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    return row ?? null;
  }

  async createUser(input: {
    email: string;
    passwordHash: string;
    name: string;
    role: "fan" | "admin";
  }): Promise<UserRecord> {
    try {
      const [row] = await this.db
        .insert(users)
        .values({
          email: input.email.trim().toLowerCase(),
          passwordHash: input.passwordHash,
          name: input.name,
          role: input.role,
        })
        .returning();
      if (!row) throw new Error("User insert returned no row.");
      return row;
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new DuplicateError("Email is already registered.");
      }
      throw err;
    }
  }

  async listMatches(): Promise<MatchRecord[]> {
    const rows = await this.db.select().from(matches).orderBy(asc(matches.createdAt));
    return rows.map(mapMatchRow);
  }

  async getMatchById(matchId: string): Promise<MatchRecord | null> {
    const [row] = await this.db.select().from(matches).where(eq(matches.id, matchId)).limit(1);
    return row ? mapMatchRow(row) : null;
  }

  async ensureDemoMatch(): Promise<MatchRecord> {
    const existing = await this.getMatchById("demo");
    if (existing) return existing;

    await this.db.transaction(async (tx) => {
      await tx
        .insert(matches)
        .values({
          id: "demo",
          series: "Krikbuzz Demo Series · Match 1",
          venue: "Coastal Stadium, Mumbai",
          format: "T20",
          status: "live",
          teamAName: "Royal Titans",
          teamACode: "RYT",
          teamBName: "Blue Chargers",
          teamBCode: "BLC",
          tossSummary: "Blue Chargers won the toss and opted to bowl",
          currentInnings: 1,
          nextSeq: 1,
          target: null,
          oversPerInnings: 20,
        })
        .onConflictDoNothing({ target: matches.id });

      await tx
        .insert(innings)
        .values([
          {
            matchId: "demo",
            inningsNumber: 1,
            battingTeamName: "Royal Titans",
            battingTeamCode: "RYT",
            bowlingTeamName: "Blue Chargers",
            bowlingTeamCode: "BLC",
          },
          {
            matchId: "demo",
            inningsNumber: 2,
            battingTeamName: "Blue Chargers",
            battingTeamCode: "BLC",
            bowlingTeamName: "Royal Titans",
            bowlingTeamCode: "RYT",
          },
        ])
        .onConflictDoNothing();
    });

    const created = await this.getMatchById("demo");
    if (!created) throw new Error("Failed to initialize demo match.");
    return created;
  }

  async updateMatchState(
    matchId: string,
    patch: { currentInnings?: 1 | 2; target?: number | null; status?: MatchRecord["status"] },
  ): Promise<MatchRecord> {
    const [updated] = await this.db
      .update(matches)
      .set({
        ...(patch.currentInnings !== undefined ? { currentInnings: patch.currentInnings } : {}),
        ...(patch.target !== undefined ? { target: patch.target } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(matches.id, matchId))
      .returning();
    if (!updated) throw new NotFoundError(`Match ${matchId} not found`);
    return updated;
  }

  async getBallsSince(matchId: string, sinceSeq: number): Promise<PersistedBall[]> {
    const rows = await this.db
      .select()
      .from(balls)
      .where(and(eq(balls.matchId, matchId), gt(balls.seq, sinceSeq)))
      .orderBy(asc(balls.seq));
    return rows.map(mapBallRow);
  }

  async appendDelivery(
    matchId: string,
    input: DeliveryInput,
  ): Promise<{ ball: PersistedBall; match: MatchRecord }> {
    return this.db.transaction(async (tx) => {
      // Lock match row so concurrent deliveries cannot race on `nextSeq` or legal ball counts.
      const locked = await tx.execute(
        sql`SELECT * FROM matches WHERE id = ${matchId} FOR UPDATE`,
      );
      if (locked.rows.length === 0) {
        throw new NotFoundError(`Match ${matchId} not found`);
      }

      const [currentMatch] = await tx
        .select()
        .from(matches)
        .where(eq(matches.id, matchId))
        .limit(1);
      if (!currentMatch) throw new NotFoundError(`Match ${matchId} not found`);

      const activeCycle = currentMatch.cycleNumber ?? 1;
      const [legalCountRow] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(balls)
        .where(
          and(
            eq(balls.matchId, matchId),
            eq(balls.cycleNumber, activeCycle),
            eq(balls.inningsNumber, input.inningsNumber),
            eq(balls.isLegalDelivery, true),
          ),
        );

      const priorLegal = legalCountRow?.count ?? 0;
      const coords = computeNextBallCoordinates(priorLegal, input.extraType);
      const seq = currentMatch.nextSeq;
      const totalRuns = input.runsBatter + input.runsExtras;

      const [insertedBall] = await tx
        .insert(balls)
        .values({
          matchId,
          seq,
          cycleNumber: activeCycle,
          inningsNumber: input.inningsNumber,
          overNumber: coords.overNumber,
          legalBallInOver: coords.legalBallInOver,
          isLegalDelivery: coords.isLegalDelivery,
          batterName: input.batterName,
          bowlerName: input.bowlerName,
          runsBatter: input.runsBatter,
          runsExtras: input.runsExtras,
          totalRuns,
          extraType: input.extraType,
          isWicket: input.isWicket,
          wicketType: input.wicketType ?? null,
          dismissedBatter: input.dismissedBatter ?? null,
          commentary: null,
          commentaryStatus: "pending",
        })
        .returning();

      if (!insertedBall) throw new Error("Ball insert returned no row.");

      const [updatedMatch] = await tx
        .update(matches)
        .set({ nextSeq: seq + 1, updatedAt: new Date() })
        .where(eq(matches.id, matchId))
        .returning();

      if (!updatedMatch) throw new Error("Match update returned no row.");

      // Keep innings aggregates derived from persisted balls atomically (scoped to active cycle).
      const [agg] = await tx
        .select({
          runs: sql<number>`coalesce(sum(${balls.totalRuns}), 0)::int`,
          wickets: sql<number>`coalesce(sum(case when ${balls.isWicket} then 1 else 0 end), 0)::int`,
          legalBalls: sql<number>`coalesce(sum(case when ${balls.isLegalDelivery} then 1 else 0 end), 0)::int`,
          wides: sql<number>`coalesce(sum(case when ${balls.extraType} = 'wide' then ${balls.runsExtras} else 0 end), 0)::int`,
          noBalls: sql<number>`coalesce(sum(case when ${balls.extraType} = 'no_ball' then ${balls.runsExtras} else 0 end), 0)::int`,
          byes: sql<number>`coalesce(sum(case when ${balls.extraType} = 'bye' then ${balls.runsExtras} else 0 end), 0)::int`,
          legByes: sql<number>`coalesce(sum(case when ${balls.extraType} = 'leg_bye' then ${balls.runsExtras} else 0 end), 0)::int`,
        })
        .from(balls)
        .where(
          and(
            eq(balls.matchId, matchId),
            eq(balls.cycleNumber, activeCycle),
            eq(balls.inningsNumber, input.inningsNumber),
          ),
        );

      if (agg) {
        await tx
          .update(innings)
          .set({
            runs: agg.runs,
            wickets: agg.wickets,
            legalBalls: agg.legalBalls,
            extrasWides: agg.wides,
            extrasNoBalls: agg.noBalls,
            extrasByes: agg.byes,
            extrasLegByes: agg.legByes,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(innings.matchId, matchId),
              eq(innings.cycleNumber, activeCycle),
              eq(innings.inningsNumber, input.inningsNumber),
            ),
          );
      }

      return { ball: mapBallRow(insertedBall), match: updatedMatch };
    });
  }

  async advanceDemoCycle(matchId: string): Promise<MatchRecord> {
    return this.db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM matches WHERE id = ${matchId} FOR UPDATE`);
      const [current] = await tx
        .select()
        .from(matches)
        .where(eq(matches.id, matchId))
        .limit(1);
      if (!current) throw new NotFoundError(`Match ${matchId} not found`);

      const nextCycle = (current.cycleNumber ?? 1) + 1;
      const [updated] = await tx
        .update(matches)
        .set({
          cycleNumber: nextCycle,
          currentInnings: 1,
          target: null,
          status: "live",
          updatedAt: new Date(),
        })
        .where(eq(matches.id, matchId))
        .returning();
      if (!updated) throw new Error("Failed to advance match cycle.");

      await tx
        .insert(innings)
        .values([
          {
            matchId,
            cycleNumber: nextCycle,
            inningsNumber: 1,
            battingTeamName: current.teamAName,
            battingTeamCode: current.teamACode,
            bowlingTeamName: current.teamBName,
            bowlingTeamCode: current.teamBCode,
          },
          {
            matchId,
            cycleNumber: nextCycle,
            inningsNumber: 2,
            battingTeamName: current.teamBName,
            battingTeamCode: current.teamBCode,
            bowlingTeamName: current.teamAName,
            bowlingTeamCode: current.teamACode,
          },
        ])
        .onConflictDoNothing();

      return updated;
    });
  }

  async saveInningsSummary(input: {
    matchId: string;
    cycleNumber: number;
    inningsNumber: number;
    summary: string;
    highlights: string[];
    source: string;
  }): Promise<InningsSummaryRecord> {
    const [row] = await this.db
      .insert(inningsSummaries)
      .values({
        matchId: input.matchId,
        cycleNumber: input.cycleNumber,
        inningsNumber: input.inningsNumber,
        summary: input.summary,
        highlightsJson: input.highlights,
        source: input.source,
      })
      .onConflictDoUpdate({
        target: [
          inningsSummaries.matchId,
          inningsSummaries.cycleNumber,
          inningsSummaries.inningsNumber,
        ],
        set: {
          summary: input.summary,
          highlightsJson: input.highlights,
          source: input.source,
        },
      })
      .returning();
    if (!row) throw new Error("Innings summary insert returned no row.");
    return {
      id: row.id,
      matchId: row.matchId,
      cycleNumber: row.cycleNumber,
      inningsNumber: row.inningsNumber,
      summary: row.summary,
      highlights: Array.isArray(row.highlightsJson)
        ? row.highlightsJson.map((h) => String(h))
        : [],
      source: row.source,
      createdAt: row.createdAt,
    };
  }

  async getInningsSummaries(
    matchId: string,
    cycleNumber?: number,
  ): Promise<InningsSummaryRecord[]> {
    const conditions = [eq(inningsSummaries.matchId, matchId)];
    if (cycleNumber !== undefined) {
      conditions.push(eq(inningsSummaries.cycleNumber, cycleNumber));
    }
    const rows = await this.db
      .select()
      .from(inningsSummaries)
      .where(and(...conditions))
      .orderBy(asc(inningsSummaries.cycleNumber), asc(inningsSummaries.inningsNumber));
    return rows.map((row) => ({
      id: row.id,
      matchId: row.matchId,
      cycleNumber: row.cycleNumber,
      inningsNumber: row.inningsNumber,
      summary: row.summary,
      highlights: Array.isArray(row.highlightsJson)
        ? row.highlightsJson.map((h) => String(h))
        : [],
      source: row.source,
      createdAt: row.createdAt,
    }));
  }

  async updateBallCommentary(
    matchId: string,
    seq: number,
    commentary: string,
    status: "fallback" | "ready" | "failed" = "ready",
  ): Promise<void> {
    if (status === "failed") {
      await this.db
        .update(balls)
        .set({ commentaryStatus: "failed" })
        .where(
          and(eq(balls.matchId, matchId), eq(balls.seq, seq), sql`${balls.commentary} IS NULL`),
        );
      return;
    }

    if (status === "fallback") {
      // Never downgrade already-enriched Gemini AI commentary with a fallback line.
      await this.db
        .update(balls)
        .set({ commentary, commentaryStatus: "fallback" })
        .where(
          and(
            eq(balls.matchId, matchId),
            eq(balls.seq, seq),
            sql`(${balls.commentary} IS NULL OR ${balls.commentaryStatus} IN ('pending', 'failed'))`,
          ),
        );
      return;
    }

    // status === "ready" (Gemini AI): enriches pending, failed, or provisional fallback entries.
    await this.db
      .update(balls)
      .set({ commentary, commentaryStatus: "ready" })
      .where(
        and(
          eq(balls.matchId, matchId),
          eq(balls.seq, seq),
          sql`${balls.commentaryStatus} <> 'ready'`,
        ),
      );
  }

  async createPrediction(input: {
    matchId: string;
    userId: string;
    cycleNumber?: number;
    inningsNumber: number;
    overNumber: number;
    bucket: "0-5" | "6-10" | "11+";
  }): Promise<PredictionRecord> {
    try {
      const [row] = await this.db
        .insert(predictions)
        .values({
          matchId: input.matchId,
          userId: input.userId,
          cycleNumber: input.cycleNumber ?? 1,
          inningsNumber: input.inningsNumber,
          overNumber: input.overNumber,
          bucket: input.bucket,
          status: "pending",
        })
        .returning();
      if (!row) throw new Error("Prediction insert returned no row.");
      return mapPredictionRow(row);
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new DuplicateError("Prediction already submitted for this over.");
      }
      throw err;
    }
  }

  async getUserPredictions(
    matchId: string,
    userId: string,
    cycleNumber?: number,
  ): Promise<PredictionRecord[]> {
    const conditions = [eq(predictions.matchId, matchId), eq(predictions.userId, userId)];
    if (cycleNumber !== undefined) {
      conditions.push(eq(predictions.cycleNumber, cycleNumber));
    }
    const rows = await this.db
      .select()
      .from(predictions)
      .where(and(...conditions))
      .orderBy(
        asc(predictions.cycleNumber),
        asc(predictions.inningsNumber),
        asc(predictions.overNumber),
      );
    return rows.map(mapPredictionRow);
  }

  async lockPredictionsForOver(
    matchId: string,
    inningsNumber: number,
    overNumber: number,
    cycleNumber?: number,
  ): Promise<number> {
    const conditions = [
      eq(predictions.matchId, matchId),
      eq(predictions.inningsNumber, inningsNumber),
      eq(predictions.overNumber, overNumber),
      eq(predictions.status, "pending"),
    ];
    if (cycleNumber !== undefined) {
      conditions.push(eq(predictions.cycleNumber, cycleNumber));
    }
    const rows = await this.db
      .update(predictions)
      .set({ status: "locked" })
      .where(and(...conditions))
      .returning({ id: predictions.id });
    return rows.length;
  }

  async settlePredictionsForOver(
    matchId: string,
    inningsNumber: number,
    overNumber: number,
    actualRuns: number,
    cycleNumber?: number,
  ): Promise<PredictionRecord[]> {
    const actualBucket = classifyRunBucket(actualRuns);
    return this.db.transaction(async (tx) => {
      const conditions = [
        eq(predictions.matchId, matchId),
        eq(predictions.inningsNumber, inningsNumber),
        eq(predictions.overNumber, overNumber),
        sql`${predictions.status} <> 'settled'`,
      ];
      if (cycleNumber !== undefined) {
        conditions.push(eq(predictions.cycleNumber, cycleNumber));
      }
      const unsettled = await tx
        .select()
        .from(predictions)
        .where(and(...conditions));

      const settled: PredictionRecord[] = [];
      for (const pred of unsettled) {
        const points = scorePredictionBucket(pred.bucket, actualBucket);
        const [updated] = await tx
          .update(predictions)
          .set({
            status: "settled",
            actualRuns,
            actualBucket,
            pointsAwarded: points,
            settledAt: new Date(),
          })
          .where(eq(predictions.id, pred.id))
          .returning();
        if (updated) settled.push(mapPredictionRow(updated));
      }
      return settled;
    });
  }

  async getLeaderboard(matchId: string): Promise<LeaderboardRow[]> {
    const rows = await this.db
      .select({
        userId: predictions.userId,
        name: users.name,
        points: sql<number>`coalesce(sum(${predictions.pointsAwarded}), 0)::int`,
        exactCount: sql<number>`coalesce(sum(case when ${predictions.pointsAwarded} = 10 then 1 else 0 end), 0)::int`,
        adjacentCount: sql<number>`coalesce(sum(case when ${predictions.pointsAwarded} = 3 then 1 else 0 end), 0)::int`,
        predictionsCount: sql<number>`count(*)::int`,
      })
      .from(predictions)
      .innerJoin(users, eq(predictions.userId, users.id))
      .where(and(eq(predictions.matchId, matchId), eq(predictions.status, "settled")))
      .groupBy(predictions.userId, users.name)
      .orderBy(
        desc(sql`coalesce(sum(${predictions.pointsAwarded}), 0)`),
        desc(sql`coalesce(sum(case when ${predictions.pointsAwarded} = 10 then 1 else 0 end), 0)`),
      );

    return rows.map((row, index) => ({
      rank: index + 1,
      ...row,
    }));
  }

  async createChatMessage(input: {
    matchId: string;
    userId: string;
    text: string;
  }): Promise<ChatRecord> {
    const [inserted] = await this.db
      .insert(chatMessages)
      .values({
        matchId: input.matchId,
        userId: input.userId,
        text: input.text,
        moderationStatus: "approved",
      })
      .returning();
    if (!inserted) throw new Error("Chat insert returned no row.");

    const [user] = await this.db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, input.userId))
      .limit(1);

    return {
      id: inserted.id,
      matchId: inserted.matchId,
      userId: inserted.userId,
      userName: user?.name ?? "Fan",
      text: inserted.text,
      createdAt: inserted.createdAt,
    };
  }

  async listChatMessages(matchId: string, limit = 50): Promise<ChatRecord[]> {
    const rows = await this.db
      .select({
        id: chatMessages.id,
        matchId: chatMessages.matchId,
        userId: chatMessages.userId,
        userName: users.name,
        text: chatMessages.text,
        createdAt: chatMessages.createdAt,
      })
      .from(chatMessages)
      .innerJoin(users, eq(chatMessages.userId, users.id))
      .where(eq(chatMessages.matchId, matchId))
      .orderBy(desc(chatMessages.createdAt))
      .limit(limit);

    return rows.reverse();
  }

  async acquireSimulatorLock(matchId: string, holderId: string, ttlMs: number): Promise<boolean> {
    const now = new Date();
    const lockedUntil = new Date(now.getTime() + ttlMs);

    const rows = await this.db
      .insert(simulatorLocks)
      .values({ matchId, holderId, lockedUntil, updatedAt: now })
      .onConflictDoUpdate({
        target: simulatorLocks.matchId,
        set: { holderId, lockedUntil, updatedAt: now },
        where: sql`${simulatorLocks.holderId} = ${holderId} OR ${simulatorLocks.lockedUntil} < ${now}`,
      })
      .returning({ matchId: simulatorLocks.matchId });

    return rows.length > 0;
  }

  async releaseSimulatorLock(matchId: string, holderId: string): Promise<void> {
    await this.db
      .delete(simulatorLocks)
      .where(and(eq(simulatorLocks.matchId, matchId), eq(simulatorLocks.holderId, holderId)));
  }

  async upsertProviderMatch(summary: NormalizedMatchSummary): Promise<MatchRecord> {
    const oversPerInnings = summary.format === "ODI" ? 50 : summary.format === "TEST" ? 90 : 20;
    const currentInnings = summary.scores.length >= 2 ? 2 : 1;
    const scheduledAt = summary.scheduledAt ? new Date(summary.scheduledAt) : null;
    const lastSyncedAt = new Date(summary.lastSyncedAt);

    const [row] = await this.db
      .insert(matches)
      .values({
        id: summary.internalId,
        series: summary.series,
        venue: summary.venue,
        format: summary.format,
        status: summary.status,
        source: "provider_live",
        provider: summary.provider,
        externalMatchId: summary.externalMatchId,
        seriesId: summary.seriesId,
        statusText: summary.statusText,
        scheduledAt,
        bbbEnabled: summary.bbbEnabled,
        hasSquad: summary.hasSquad,
        scoresJson: summary.scores,
        lastSyncedAt,
        teamAName: summary.teamA.name,
        teamACode: summary.teamA.code,
        teamBName: summary.teamB.name,
        teamBCode: summary.teamB.code,
        tossSummary: summary.statusText || `${summary.teamA.name} vs ${summary.teamB.name}`,
        currentInnings,
        nextSeq: 1,
        target: null,
        oversPerInnings,
      })
      .onConflictDoUpdate({
        target: [matches.provider, matches.externalMatchId],
        set: {
          series: summary.series,
          venue: summary.venue,
          format: summary.format,
          status: summary.status,
          statusText: summary.statusText,
          scheduledAt,
          bbbEnabled: summary.bbbEnabled,
          hasSquad: summary.hasSquad,
          // Preserve previously valid scores if a partial response omits them.
          ...(summary.scores.length > 0 ? { scoresJson: summary.scores } : {}),
          lastSyncedAt,
          teamAName: summary.teamA.name,
          teamACode: summary.teamA.code,
          teamBName: summary.teamB.name,
          teamBCode: summary.teamB.code,
          currentInnings,
          updatedAt: new Date(),
        },
      })
      .returning();

    if (!row) throw new Error("Provider match upsert returned no row.");
    return mapMatchRow(row);
  }
}
