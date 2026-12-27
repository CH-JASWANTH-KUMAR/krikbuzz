import { randomUUID } from "node:crypto";
import type { NormalizedMatchSummary } from "../modules/cricket-data/models/normalized-cricket-data.js";
import {
  classifyRunBucket,
  computeNextBallCoordinates,
  scorePredictionBucket,
  type DeliveryInput,
  type PersistedBall,
} from "../modules/matches/scoring.js";
import type {
  ChatRecord,
  InningsSummaryRecord,
  KrikbuzzRepository,
  LeaderboardRow,
  MatchRecord,
  PredictionRecord,
  UserRecord,
} from "./types.js";

export class DuplicateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DuplicateError";
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

/**
 * Deterministic in-memory repository used strictly for unit/integration tests
 * and local development when DATABASE_URL is not configured.
 */
export class InMemoryRepository implements KrikbuzzRepository {
  private readonly users = new Map<string, UserRecord>();
  private readonly usersByEmail = new Map<string, UserRecord>();
  private readonly matches = new Map<string, MatchRecord>();
  private readonly balls = new Map<string, PersistedBall[]>();
  private readonly predictions = new Map<string, PredictionRecord>();
  private readonly chats = new Map<string, ChatRecord[]>();
  private readonly summaries = new Map<string, InningsSummaryRecord[]>();

  constructor() {
    void this.ensureDemoMatch();
  }

  findUserByEmail(email: string): Promise<UserRecord | null> {
    return Promise.resolve(this.usersByEmail.get(email.toLowerCase()) ?? null);
  }

  findUserById(userId: string): Promise<UserRecord | null> {
    return Promise.resolve(this.users.get(userId) ?? null);
  }

  deleteUserById(userId: string): boolean {
    const existing = this.users.get(userId);
    if (!existing) return false;
    this.users.delete(userId);
    this.usersByEmail.delete(existing.email);
    return true;
  }

  createUser(input: {
    email: string;
    passwordHash: string;
    name: string;
    role: "fan" | "admin";
  }): Promise<UserRecord> {
    const normalized = input.email.toLowerCase();
    if (this.usersByEmail.has(normalized)) {
      return Promise.reject(new DuplicateError("Email is already registered."));
    }
    const record: UserRecord = {
      id: randomUUID(),
      email: normalized,
      passwordHash: input.passwordHash,
      name: input.name,
      role: input.role,
      createdAt: new Date(),
    };
    this.users.set(record.id, record);
    this.usersByEmail.set(normalized, record);
    return Promise.resolve(record);
  }

  listMatches(): Promise<MatchRecord[]> {
    return Promise.resolve([...this.matches.values()]);
  }

  getMatchById(matchId: string): Promise<MatchRecord | null> {
    return Promise.resolve(this.matches.get(matchId) ?? null);
  }

  ensureDemoMatch(): Promise<MatchRecord> {
    const existing = this.matches.get("demo");
    if (existing) return Promise.resolve(existing);

    const demo: MatchRecord = {
      id: "demo",
      series: "Krikbuzz Demo Series · Match 1",
      venue: "Coastal Stadium, Mumbai",
      format: "T20",
      status: "live",
      source: "simulated",
      teamAName: "Royal Titans",
      teamACode: "RYT",
      teamBName: "Blue Chargers",
      teamBCode: "BLC",
      tossSummary: "Blue Chargers won the toss and opted to bowl",
      currentInnings: 1,
      cycleNumber: 1,
      nextSeq: 1,
      target: null,
      oversPerInnings: 20,
    };
    this.matches.set("demo", demo);
    this.balls.set("demo", []);
    this.chats.set("demo", []);
    return Promise.resolve(demo);
  }

  updateMatchState(
    matchId: string,
    patch: { currentInnings?: 1 | 2; target?: number | null; status?: MatchRecord["status"] },
  ): Promise<MatchRecord> {
    const match = this.matches.get(matchId);
    if (!match) return Promise.reject(new NotFoundError(`Match ${matchId} not found`));
    if (patch.currentInnings !== undefined) match.currentInnings = patch.currentInnings;
    if (patch.target !== undefined) match.target = patch.target;
    if (patch.status !== undefined) match.status = patch.status;
    return Promise.resolve({ ...match });
  }

  getBallsSince(matchId: string, sinceSeq: number): Promise<PersistedBall[]> {
    const list = this.balls.get(matchId) ?? [];
    return Promise.resolve(list.filter((b) => b.seq > sinceSeq).sort((a, b) => a.seq - b.seq));
  }

  appendDelivery(
    matchId: string,
    input: DeliveryInput,
  ): Promise<{ ball: PersistedBall; match: MatchRecord }> {
    const match = this.matches.get(matchId);
    if (!match) return Promise.reject(new NotFoundError(`Match ${matchId} not found`));

    const list = this.balls.get(matchId) ?? [];
    const activeCycle = match.cycleNumber ?? 1;
    const priorLegal = list.filter(
      (b) =>
        (b.cycleNumber ?? 1) === activeCycle &&
        b.inningsNumber === input.inningsNumber &&
        b.isLegalDelivery,
    ).length;

    const coords = computeNextBallCoordinates(priorLegal, input.extraType);
    const seq = match.nextSeq;
    match.nextSeq += 1;

    const ball: PersistedBall = {
      id: randomUUID(),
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
      totalRuns: input.runsBatter + input.runsExtras,
      extraType: input.extraType,
      isWicket: input.isWicket,
      wicketType: input.wicketType ?? null,
      dismissedBatter: input.dismissedBatter ?? null,
      commentary: null,
      commentaryStatus: "pending",
      createdAt: new Date(),
    };

    list.push(ball);
    this.balls.set(matchId, list);
    return Promise.resolve({ ball, match: { ...match } });
  }

  updateBallCommentary(
    matchId: string,
    seq: number,
    commentary: string,
    status: "fallback" | "ready" | "failed" = "ready",
  ): Promise<void> {
    const list = this.balls.get(matchId) ?? [];
    const ball = list.find((b) => b.seq === seq);
    if (!ball) return Promise.resolve();

    if (status === "failed") {
      if (!ball.commentary) {
        ball.commentaryStatus = "failed";
      }
      return Promise.resolve();
    }

    if (status === "fallback") {
      // Never downgrade already-enriched Gemini AI commentary with a fallback line.
      if (
        !ball.commentary ||
        ball.commentaryStatus === "pending" ||
        ball.commentaryStatus === "failed"
      ) {
        ball.commentary = commentary;
        ball.commentaryStatus = "fallback";
      }
      return Promise.resolve();
    }

    // status === "ready" (Gemini AI): enriches pending, failed, or provisional fallback entries.
    if (ball.commentaryStatus !== "ready") {
      ball.commentary = commentary;
      ball.commentaryStatus = "ready";
    }
    return Promise.resolve();
  }

  advanceDemoCycle(matchId: string): Promise<MatchRecord> {
    const match = this.matches.get(matchId);
    if (!match) return Promise.reject(new NotFoundError(`Match ${matchId} not found`));
    match.cycleNumber = (match.cycleNumber ?? 1) + 1;
    match.currentInnings = 1;
    match.target = null;
    match.status = "live";
    return Promise.resolve({ ...match });
  }

  saveInningsSummary(input: {
    matchId: string;
    cycleNumber: number;
    inningsNumber: number;
    summary: string;
    highlights: string[];
    source: string;
  }): Promise<InningsSummaryRecord> {
    const list = this.summaries.get(input.matchId) ?? [];
    const existingIdx = list.findIndex(
      (s) => s.cycleNumber === input.cycleNumber && s.inningsNumber === input.inningsNumber,
    );
    const record: InningsSummaryRecord = {
      id: existingIdx >= 0 ? list[existingIdx]!.id : randomUUID(),
      matchId: input.matchId,
      cycleNumber: input.cycleNumber,
      inningsNumber: input.inningsNumber,
      summary: input.summary,
      highlights: input.highlights,
      source: input.source,
      createdAt: new Date(),
    };
    if (existingIdx >= 0) list[existingIdx] = record;
    else list.push(record);
    this.summaries.set(input.matchId, list);
    return Promise.resolve(record);
  }

  getInningsSummaries(matchId: string, cycleNumber?: number): Promise<InningsSummaryRecord[]> {
    const list = this.summaries.get(matchId) ?? [];
    const filtered =
      cycleNumber !== undefined ? list.filter((s) => s.cycleNumber === cycleNumber) : list;
    return Promise.resolve(
      filtered
        .slice()
        .sort((a, b) => a.cycleNumber - b.cycleNumber || a.inningsNumber - b.inningsNumber),
    );
  }

  createPrediction(input: {
    matchId: string;
    userId: string;
    cycleNumber?: number;
    inningsNumber: number;
    overNumber: number;
    bucket: "0-5" | "6-10" | "11+";
  }): Promise<PredictionRecord> {
    if (!this.matches.has(input.matchId)) {
      return Promise.reject(new NotFoundError(`Match ${input.matchId} not found`));
    }
    const cycleNumber = input.cycleNumber ?? 1;
    const key = `${input.userId}:${input.matchId}:${cycleNumber}:${input.inningsNumber}:${input.overNumber}`;
    if (this.predictions.has(key)) {
      return Promise.reject(new DuplicateError("Prediction already submitted for this over."));
    }
    const record: PredictionRecord = {
      id: randomUUID(),
      matchId: input.matchId,
      userId: input.userId,
      cycleNumber,
      inningsNumber: input.inningsNumber,
      overNumber: input.overNumber,
      bucket: input.bucket,
      status: "pending",
      actualRuns: null,
      actualBucket: null,
      pointsAwarded: null,
      createdAt: new Date(),
      settledAt: null,
    };
    this.predictions.set(key, record);
    return Promise.resolve(record);
  }

  getUserPredictions(
    matchId: string,
    userId: string,
    cycleNumber?: number,
  ): Promise<PredictionRecord[]> {
    const rows = [...this.predictions.values()]
      .filter(
        (p) =>
          p.matchId === matchId &&
          p.userId === userId &&
          (cycleNumber === undefined || (p.cycleNumber ?? 1) === cycleNumber),
      )
      .sort(
        (a, b) =>
          (a.cycleNumber ?? 1) - (b.cycleNumber ?? 1) ||
          a.inningsNumber - b.inningsNumber ||
          a.overNumber - b.overNumber,
      );
    return Promise.resolve(rows.map((r) => ({ ...r })));
  }

  lockPredictionsForOver(
    matchId: string,
    inningsNumber: number,
    overNumber: number,
    cycleNumber?: number,
  ): Promise<number> {
    let locked = 0;
    for (const pred of this.predictions.values()) {
      if (
        pred.matchId === matchId &&
        pred.inningsNumber === inningsNumber &&
        pred.overNumber === overNumber &&
        (cycleNumber === undefined || (pred.cycleNumber ?? 1) === cycleNumber) &&
        pred.status === "pending"
      ) {
        pred.status = "locked";
        locked += 1;
      }
    }
    return Promise.resolve(locked);
  }

  settlePredictionsForOver(
    matchId: string,
    inningsNumber: number,
    overNumber: number,
    actualRuns: number,
    cycleNumber?: number,
  ): Promise<PredictionRecord[]> {
    const actualBucket = classifyRunBucket(actualRuns);
    const settled: PredictionRecord[] = [];
    for (const pred of this.predictions.values()) {
      if (
        pred.matchId === matchId &&
        pred.inningsNumber === inningsNumber &&
        pred.overNumber === overNumber &&
        (cycleNumber === undefined || (pred.cycleNumber ?? 1) === cycleNumber) &&
        pred.status !== "settled"
      ) {
        pred.status = "settled";
        pred.actualRuns = actualRuns;
        pred.actualBucket = actualBucket;
        pred.pointsAwarded = scorePredictionBucket(pred.bucket, actualBucket);
        pred.settledAt = new Date();
        settled.push({ ...pred });
      }
    }
    return Promise.resolve(settled);
  }

  getLeaderboard(matchId: string): Promise<LeaderboardRow[]> {
    const totals = new Map<
      string,
      { points: number; exactCount: number; adjacentCount: number; predictionsCount: number }
    >();
    for (const pred of this.predictions.values()) {
      if (pred.matchId !== matchId || pred.status !== "settled") continue;
      const entry = totals.get(pred.userId) ?? {
        points: 0,
        exactCount: 0,
        adjacentCount: 0,
        predictionsCount: 0,
      };
      const pts = pred.pointsAwarded ?? 0;
      entry.points += pts;
      entry.predictionsCount += 1;
      if (pts === 10) entry.exactCount += 1;
      if (pts === 3) entry.adjacentCount += 1;
      totals.set(pred.userId, entry);
    }

    const sorted = [...totals.entries()]
      .map(([userId, stat]) => ({
        userId,
        name: this.users.get(userId)?.name ?? "Fan",
        ...stat,
      }))
      .sort((a, b) => b.points - a.points || b.exactCount - a.exactCount);

    return Promise.resolve(sorted.map((row, idx) => ({ rank: idx + 1, ...row })));
  }

  createChatMessage(input: { matchId: string; userId: string; text: string }): Promise<ChatRecord> {
    if (!this.matches.has(input.matchId)) {
      return Promise.reject(new NotFoundError(`Match ${input.matchId} not found`));
    }
    const list = this.chats.get(input.matchId) ?? [];
    const record: ChatRecord = {
      id: randomUUID(),
      matchId: input.matchId,
      userId: input.userId,
      userName: this.users.get(input.userId)?.name ?? "Fan",
      text: input.text,
      createdAt: new Date(),
    };
    list.push(record);
    this.chats.set(input.matchId, list);
    return Promise.resolve(record);
  }

  listChatMessages(matchId: string, limit = 50): Promise<ChatRecord[]> {
    const list = this.chats.get(matchId) ?? [];
    return Promise.resolve(list.slice(-limit));
  }

  upsertProviderMatch(summary: NormalizedMatchSummary): Promise<MatchRecord> {
    const existing = this.matches.get(summary.internalId);
    const record: MatchRecord = {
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
      scheduledAt: summary.scheduledAt ? new Date(summary.scheduledAt) : null,
      bbbEnabled: summary.bbbEnabled,
      hasSquad: summary.hasSquad,
      scores: summary.scores.length > 0 ? summary.scores : (existing?.scores ?? []),
      lastSyncedAt: new Date(summary.lastSyncedAt),
      teamAName: summary.teamA.name,
      teamACode: summary.teamA.code,
      teamBName: summary.teamB.name,
      teamBCode: summary.teamB.code,
      tossSummary: summary.statusText || `${summary.teamA.name} vs ${summary.teamB.name}`,
      currentInnings: summary.scores.length >= 2 ? 2 : 1,
      nextSeq: existing?.nextSeq ?? 1,
      target: existing?.target ?? null,
      oversPerInnings: summary.format === "ODI" ? 50 : summary.format === "TEST" ? 90 : 20,
    };
    this.matches.set(record.id, record);
    if (!this.balls.has(record.id)) this.balls.set(record.id, []);
    if (!this.chats.has(record.id)) this.chats.set(record.id, []);
    return Promise.resolve(record);
  }
}
