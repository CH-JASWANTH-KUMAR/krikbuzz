import { randomUUID } from "node:crypto";
import {
  buildDeterministicBallCommentary,
  buildDeterministicInningsSummary,
  classifyGeminiError,
  deriveInningsSummaryFacts,
  type AiProvider,
} from "../ai/provider.js";
import type { AiQuotaManager } from "../ai/quota-manager.js";
import type { RedisAiQuotaStore } from "../ai/redis-quota-store.js";
import type { WicketPushService } from "../notifications/push-service.js";
import {
  deriveInningsScore,
  isInningsComplete,
  type DeliveryInput,
  type PersistedBall,
} from "../matches/scoring.js";
import {
  applyDeliveryToBattingState,
  createInitialInningsBattingState,
  DEMO_BATTING_LINEUP,
  DEMO_BOWLERS,
  selectNextBowler,
  type InningsBattingState,
  type SupportedDismissal,
} from "./batting-state.js";
import type { KrikbuzzRepository } from "../../repositories/types.js";
import type { AppLogger } from "../../utils/logger.js";
import type { MatchWebSocketHub } from "../../websocket/hub.js";

const MAX_COMMENTARY_CONCURRENCY = 1;
const MAX_COMMENTARY_QUEUE = 60;
const MAX_COMMENTARY_RETRIES = 1;

const OUTCOMES: Array<{
  runsBatter: number;
  runsExtras: number;
  extraType: DeliveryInput["extraType"];
  isWicket: boolean;
  wicketType?: SupportedDismissal;
}> = [
  { runsBatter: 0, runsExtras: 0, extraType: "none", isWicket: false },
  { runsBatter: 1, runsExtras: 0, extraType: "none", isWicket: false },
  { runsBatter: 2, runsExtras: 0, extraType: "none", isWicket: false },
  { runsBatter: 4, runsExtras: 0, extraType: "none", isWicket: false },
  { runsBatter: 6, runsExtras: 0, extraType: "none", isWicket: false },
  { runsBatter: 0, runsExtras: 1, extraType: "wide", isWicket: false },
  { runsBatter: 1, runsExtras: 0, extraType: "none", isWicket: false },
  { runsBatter: 4, runsExtras: 0, extraType: "none", isWicket: false },
  { runsBatter: 0, runsExtras: 0, extraType: "none", isWicket: true, wicketType: "caught" },
];

export class DemoMatchSimulator {
  private timer: NodeJS.Timeout | null = null;
  private tickCount = 0;
  private readonly holderId = randomUUID();
  private readonly commentaryQueue: PersistedBall[] = [];
  private readonly seenCommentaryKeys = new Set<string>();
  private inFlightCommentary = 0;
  private stopped = false;
  private geminiCommentaryCount = 0;
  private fallbackCommentaryCount = 0;
  private battingState: InningsBattingState = createInitialInningsBattingState(DEMO_BATTING_LINEUP);
  private battingStateKey = "";
  private currentBowler: { id: string; name: string } = DEMO_BOWLERS[0]!;

  constructor(
    private readonly repo: KrikbuzzRepository,
    private readonly hub: MatchWebSocketHub,
    private readonly ai: AiProvider,
    private readonly logger: AppLogger,
    private readonly intervalMs = 3000,
    private readonly options: {
      enableAsyncAi?: boolean;
      quotaManager?: AiQuotaManager;
      quotaStore?: RedisAiQuotaStore;
      commentaryBatchSize?: number;
      pushService?: WicketPushService;
    } = {},
  ) {}

  getCommentaryStats(): {
    geminiCount: number;
    fallbackCount: number;
    queuedCount: number;
    batchSize: number;
  } {
    return {
      geminiCount: this.geminiCommentaryCount,
      fallbackCount: this.fallbackCommentaryCount,
      queuedCount: this.commentaryQueue.length,
      batchSize: Math.max(1, this.options.commentaryBatchSize ?? 6),
    };
  }

  start(matchId = "demo"): void {
    if (this.timer) return;
    this.stopped = false;
    this.logger.info({ matchId, intervalMs: this.intervalMs }, "Starting demo match simulator");
    this.timer = setInterval(() => {
      void this.tickWithLock(matchId).catch((err: unknown) => {
        this.logger.error({ err, matchId }, "Simulator delivery failed");
      });
    }, this.intervalMs);
    this.timer.unref();
  }

  private async tickWithLock(matchId: string): Promise<void> {
    if (this.repo.acquireSimulatorLock) {
      const acquired = await this.repo.acquireSimulatorLock(
        matchId,
        this.holderId,
        Math.max(this.intervalMs * 2, 5_000),
      );
      if (!acquired) {
        this.logger.debug({ matchId }, "Skipping simulator tick — lock held by another instance");
        return;
      }
    }
    await this.emitSingleDelivery(matchId);
  }

  stop(): void {
    this.stopped = true;
    if (this.commentaryQueue.length > 0) {
      void this.flushCommentaryQueue();
    }
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = null;
    if (this.repo.releaseSimulatorLock) {
      void this.repo.releaseSimulatorLock("demo", this.holderId).catch(() => {});
    }
  }

  async emitSingleDelivery(matchId = "demo"): Promise<PersistedBall> {
    let match = await this.repo.ensureDemoMatch();
    const existingBalls = await this.repo.getBallsSince(matchId, 0);
    let activeCycle = match.cycleNumber ?? 1;
    let currentInningsNum: 1 | 2 = match.currentInnings === 2 ? 2 : 1;
    let currentScore = deriveInningsScore(existingBalls, currentInningsNum, activeCycle);

    const preCompletion = isInningsComplete({
      inningsNumber: currentInningsNum,
      runs: currentScore.runs,
      wickets: currentScore.wickets,
      legalBalls: currentScore.legalBalls,
      oversPerInnings: match.oversPerInnings,
      target: match.target,
    });

    // If a prior state already finished an innings/match (e.g. after restart), advance cleanly first.
    if (preCompletion.complete || match.status === "completed") {
      if (currentInningsNum === 1 && match.status !== "completed") {
        const target = currentScore.runs + 1;
        match = await this.repo.updateMatchState(matchId, {
          currentInnings: 2,
          target,
          status: "live",
        });
        this.hub.broadcastJson(matchId, {
          type: "match.state",
          matchId,
          cycleNumber: activeCycle,
          status: "live",
          currentInnings: 2,
          target,
          reason: preCompletion.reason,
        });
        currentInningsNum = 2;
        currentScore = deriveInningsScore(existingBalls, 2, activeCycle);
      } else {
        // Complete previous cycle persistently and immediately roll into the next cycle
        // while keeping `seq` strictly monotonic and retaining all historical rows.
        match = await this.repo.advanceDemoCycle(matchId);
        activeCycle = match.cycleNumber ?? activeCycle + 1;
        currentInningsNum = 1;
        currentScore = deriveInningsScore(existingBalls, 1, activeCycle);
        this.hub.broadcastJson(matchId, {
          type: "match.state",
          matchId,
          cycleNumber: activeCycle,
          status: "live",
          currentInnings: 1,
          target: null,
          reason: "new_cycle_started",
        });
        this.logger.info(
          { matchId, cycleNumber: activeCycle, nextSeq: match.nextSeq },
          "Demo match cycle rolled over cleanly — history and monotonic seq preserved",
        );
      }
    }

    // Ensure batting lineup state is scoped strictly to (matchId, cycleNumber, inningsNumber).
    const stateKey = `${matchId}:${activeCycle}:${currentInningsNum}`;
    if (this.battingStateKey !== stateKey) {
      this.battingState = createInitialInningsBattingState(DEMO_BATTING_LINEUP);
      this.battingStateKey = stateKey;
      this.currentBowler = selectNextBowler(this.battingState, DEMO_BOWLERS);
    }

    const rawOutcome = OUTCOMES[this.tickCount % OUTCOMES.length]!;
    // Defensive guard: never emit a wicket if this innings is already at 10 wickets.
    const outcome =
      rawOutcome.isWicket && currentScore.wickets >= 10
        ? { runsBatter: 0, runsExtras: 0, extraType: "none" as const, isWicket: false }
        : rawOutcome;

    const transition = applyDeliveryToBattingState(
      this.battingState,
      {
        runsBatter: outcome.runsBatter,
        runsExtras: outcome.runsExtras,
        extraType: outcome.extraType,
        isWicket: outcome.isWicket,
        dismissalType: outcome.isWicket ? (outcome.wicketType ?? "caught") : null,
      },
      this.currentBowler.id,
    );
    const batter = transition.strikerBefore?.name ?? DEMO_BATTING_LINEUP[0]!.name;
    const bowler = this.currentBowler.name;
    const dismissedName = transition.dismissedBatter?.name ?? (outcome.isWicket ? batter : null);
    this.battingState = transition.state;
    if (transition.overCompleted) {
      this.currentBowler = selectNextBowler(this.battingState, DEMO_BOWLERS);
    }
    this.tickCount += 1;

    const persistStart = Date.now();
    const { ball } = await this.repo.appendDelivery(matchId, {
      inningsNumber: currentInningsNum,
      batterName: batter,
      bowlerName: bowler,
      runsBatter: outcome.runsBatter,
      runsExtras: outcome.runsExtras,
      extraType: outcome.extraType,
      isWicket: Boolean(outcome.isWicket && dismissedName),
      wicketType: outcome.isWicket ? (outcome.wicketType ?? null) : null,
      dismissedBatter: dismissedName,
    });
    const ballCycle = ball.cycleNumber ?? activeCycle;

    this.logger.info(
      {
        matchId,
        cycleNumber: ballCycle,
        seq: ball.seq,
        innings: ball.inningsNumber,
        over: ball.overNumber,
        ballInOver: ball.legalBallInOver,
        persistMs: Date.now() - persistStart,
      },
      "Ball persisted",
    );

    // Lock predictions as soon as the first legal delivery of an over is persisted.
    if (ball.legalBallInOver === 1 && ball.isLegalDelivery) {
      const locked = await this.repo.lockPredictionsForOver(
        matchId,
        ball.inningsNumber,
        ball.overNumber,
        ballCycle,
      );
      this.hub.broadcastJson(matchId, {
        type: "prediction.lock",
        matchId,
        cycleNumber: ballCycle,
        innings: ball.inningsNumber,
        over: ball.overNumber,
      });
      this.logger.info(
        { matchId, cycleNumber: ballCycle, innings: ball.inningsNumber, over: ball.overNumber, locked },
        "Predictions locked",
      );
    }

    // Broadcast immediately BEFORE async AI commentary so AI never blocks live feed.
    const broadcastStart = Date.now();
    this.hub.broadcastBall(ball);
    this.logger.info(
      {
        matchId,
        cycleNumber: ballCycle,
        seq: ball.seq,
        clients: this.hub.getRoomClientCount(matchId),
        broadcastMs: Date.now() - broadcastStart,
      },
      "Ball broadcast",
    );

    // Non-blocking async Web Push notification strictly for newly persisted wicket deliveries.
    if (ball.isWicket && this.options.pushService) {
      void this.options.pushService
        .notifyWicket({
          matchId: ball.matchId,
          seq: ball.seq,
          batterName: ball.batterName,
          bowlerName: ball.bowlerName,
          inningsNumber: ball.inningsNumber,
          overNumber: ball.overNumber,
          legalBallInOver: ball.legalBallInOver,
        })
        .catch((err: unknown) => {
          this.logger.warn(
            { matchId: ball.matchId, seq: ball.seq, err: err instanceof Error ? err.message : String(err) },
            "Async wicket push notification failed",
          );
        });
    }

    // Immediately persist & broadcast provisional deterministic commentary for every delivery
    // so the feed is never blank or blocked waiting for Gemini.
    await this.emitImmediateFallback(ball);

    const postBalls = [...existingBalls, ball];
    const postScore = deriveInningsScore(postBalls, currentInningsNum, ballCycle);

    // If over completed (6th legal ball), settle predictions scoped to this cycle & broadcast leaderboard.
    if (ball.isLegalDelivery && ball.legalBallInOver === 6) {
      const overRuns = postBalls
        .filter(
          (b) =>
            (b.cycleNumber ?? 1) === ballCycle &&
            b.inningsNumber === ball.inningsNumber &&
            b.overNumber === ball.overNumber,
        )
        .reduce((sum, b) => sum + b.totalRuns, 0);
      const settled = await this.repo.settlePredictionsForOver(
        matchId,
        ball.inningsNumber,
        ball.overNumber,
        overRuns,
        ballCycle,
      );
      const leaderboard = await this.repo.getLeaderboard(matchId);
      this.hub.broadcastJson(matchId, {
        type: "leaderboard",
        matchId,
        leaderboard,
      });
      this.logger.info(
        {
          matchId,
          cycleNumber: ballCycle,
          innings: ball.inningsNumber,
          over: ball.overNumber,
          overRuns,
          settledCount: settled.length,
        },
        "Predictions settled",
      );
    }

    // Check if THIS delivery completed the innings (10th wicket, overs limit, or target reached).
    const postCompletion = isInningsComplete({
      inningsNumber: currentInningsNum,
      runs: postScore.runs,
      wickets: postScore.wickets,
      legalBalls: postScore.legalBalls,
      oversPerInnings: match.oversPerInnings,
      target: match.target,
    });

    if (postCompletion.complete) {
      // Trigger non-blocking G2 AI innings summary for the completed innings.
      void this.persistInningsSummaryAsync(matchId, postBalls, ballCycle, currentInningsNum);

      if (currentInningsNum === 1) {
        const target = postScore.runs + 1;
        await this.repo.updateMatchState(matchId, {
          currentInnings: 2,
          target,
          status: "live",
        });
        this.hub.broadcastJson(matchId, {
          type: "match.state",
          matchId,
          cycleNumber: ballCycle,
          status: "live",
          currentInnings: 2,
          target,
          reason: postCompletion.reason,
        });
        this.logger.info(
          { matchId, cycleNumber: ballCycle, target, reason: postCompletion.reason },
          "Innings 1 completed — transitioned to Innings 2",
        );
      } else {
        // Emit completed state for the finished cycle, then immediately start next persistent cycle.
        this.hub.broadcastJson(matchId, {
          type: "match.state",
          matchId,
          cycleNumber: ballCycle,
          status: "completed",
          currentInnings: 2,
          target: match.target,
          reason: postCompletion.reason,
        });
        const nextMatch = await this.repo.advanceDemoCycle(matchId);
        const nextCycle = nextMatch.cycleNumber ?? ballCycle + 1;
        this.hub.broadcastJson(matchId, {
          type: "match.state",
          matchId,
          cycleNumber: nextCycle,
          status: "live",
          currentInnings: 1,
          target: null,
          reason: "new_cycle_started",
        });
        this.logger.info(
          { matchId, completedCycle: ballCycle, nextCycle, reason: postCompletion.reason, nextSeq: nextMatch.nextSeq },
          "Demo match cycle completed — started next persistent cycle",
        );
      }
    }

    // Non-blocking bounded-concurrency async AI batch commentary queue.
    if (this.options.enableAsyncAi !== false) {
      this.enqueueCommentary(ball, postCompletion.complete);
    }

    return ball;
  }

  private enqueueCommentary(ball: PersistedBall, forceFlush = false): void {
    const key = `${ball.matchId}:${ball.seq}`;
    if (this.seenCommentaryKeys.has(key)) return;
    this.seenCommentaryKeys.add(key);
    // Keep dedup set bounded to prevent unbounded memory growth.
    if (this.seenCommentaryKeys.size > 2000) {
      const first = this.seenCommentaryKeys.values().next().value;
      if (first) this.seenCommentaryKeys.delete(first);
    }
    if (this.commentaryQueue.length >= MAX_COMMENTARY_QUEUE) {
      const dropped = this.commentaryQueue.shift()!;
      void this.recordFallbackOutcome(dropped, "queue_capacity");
    }
    this.commentaryQueue.push(ball);

    const batchSize = Math.max(1, this.options.commentaryBatchSize ?? 6);
    if (forceFlush || this.commentaryQueue.length >= batchSize) {
      this.drainCommentaryQueue(true);
    }
  }

  async flushCommentaryQueue(): Promise<void> {
    const batchSize = Math.max(1, this.options.commentaryBatchSize ?? 6);
    while (this.commentaryQueue.length > 0) {
      const batch = this.commentaryQueue.splice(0, batchSize);
      await this.processCommentaryBatch(batch);
    }
  }

  private drainCommentaryQueue(force = false): void {
    const batchSize = Math.max(1, this.options.commentaryBatchSize ?? 6);
    while (
      this.inFlightCommentary < MAX_COMMENTARY_CONCURRENCY &&
      this.commentaryQueue.length > 0 &&
      (force || this.commentaryQueue.length >= batchSize)
    ) {
      const batch = this.commentaryQueue.splice(0, batchSize);
      this.inFlightCommentary += 1;
      void this.processCommentaryBatch(batch).finally(() => {
        this.inFlightCommentary -= 1;
        if (this.commentaryQueue.length >= batchSize) {
          this.drainCommentaryQueue(false);
        }
      });
    }
  }

  private async emitImmediateFallback(ball: PersistedBall): Promise<void> {
    const fallbackLine = buildDeterministicBallCommentary(ball);
    await this.repo
      .updateBallCommentary(ball.matchId, ball.seq, fallbackLine, "fallback")
      .catch(() => {});
    this.hub.broadcastJson(ball.matchId, {
      type: "commentary",
      matchId: ball.matchId,
      seq: ball.seq,
      cycleNumber: ball.cycleNumber ?? 1,
      commentary: fallbackLine,
      source: "deterministic_fallback",
      isProvisional: true,
    });
  }

  private async recordFallbackOutcome(ball: PersistedBall, reason: string): Promise<void> {
    this.fallbackCommentaryCount += 1;
    if (this.options.quotaStore) {
      await this.options.quotaStore.recordFallback();
    } else {
      this.options.quotaManager?.recordFallback();
    }
    this.logger.debug(
      { matchId: ball.matchId, seq: ball.seq, reason, source: "deterministic_fallback" },
      "Keeping immediate deterministic commentary fallback",
    );
  }

  private async processCommentaryBatch(batch: PersistedBall[]): Promise<void> {
    if (batch.length === 0) return;
    const qm = this.options.quotaManager;
    const qs = this.options.quotaStore;

    if (!this.ai.isConfigured()) {
      for (const ball of batch) await this.recordFallbackOutcome(ball, "ai_not_configured");
      return;
    }

    if (qs) {
      // Single atomic Redis reservation per batch (NOT per ball).
      const reservation = await qs.tryReserve("commentary");
      if (!reservation.allowed) {
        for (const ball of batch) {
          await this.recordFallbackOutcome(ball, reservation.reason ?? "redis_budget_blocked");
        }
        return;
      }
    } else if (qm) {
      const allowance = qm.canRequest("commentary");
      if (!allowance.allowed) {
        for (const ball of batch) {
          await this.recordFallbackOutcome(ball, allowance.reason ?? "budget_blocked");
        }
        return;
      }
    }

    for (let attempt = 0; attempt <= MAX_COMMENTARY_RETRIES; attempt += 1) {
      try {
        if (!qs) qm?.recordAttempt("commentary");
        let lines: Map<number, string>;

        if (this.ai.generateBallCommentaryBatch) {
          const batchResult = await this.ai.generateBallCommentaryBatch(batch);
          lines = batchResult.lines;
        } else {
          lines = new Map<number, string>();
          for (const ball of batch) {
            lines.set(ball.seq, await this.ai.generateBallCommentary(ball));
          }
        }

        if (!qs) qm?.recordSuccess();
        for (const ball of batch) {
          const line = lines.get(ball.seq);
          if (!line) {
            await this.recordFallbackOutcome(ball, "missing_batch_seq");
            continue;
          }
          this.geminiCommentaryCount += 1;
          await this.repo.updateBallCommentary(ball.matchId, ball.seq, line, "ready");
          this.hub.broadcastJson(ball.matchId, {
            type: "commentary",
            matchId: ball.matchId,
            seq: ball.seq,
            cycleNumber: ball.cycleNumber ?? 1,
            commentary: line,
            source: "gemini",
            isProvisional: false,
          });
        }
        this.logger.info(
          { batchSize: batch.length, enrichedCount: lines.size, attempt, source: "gemini" },
          "Batch commentary generated",
        );
        return;
      } catch (err) {
        const classified = classifyGeminiError(err);
        if (qs) {
          await qs.recordFailure(classified, err instanceof Error ? err.message : String(err));
        } else {
          qm?.recordFailure(classified, err instanceof Error ? err.message : String(err));
        }

        if (!classified.retryable || classified.category === "rate_limited" || attempt === MAX_COMMENTARY_RETRIES) {
          this.logger.warn(
            { batchSize: batch.length, category: classified.category, status: classified.status, attempt },
            "Batch commentary falling back to deterministic lines",
          );
          for (const ball of batch) await this.recordFallbackOutcome(ball, classified.category);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
      }
    }
  }

  private async persistInningsSummaryAsync(
    matchId: string,
    allBalls: PersistedBall[],
    cycleNumber: number,
    inningsNumber: number,
  ): Promise<void> {
    try {
      const facts = deriveInningsSummaryFacts(allBalls, cycleNumber, inningsNumber);
      let output = buildDeterministicInningsSummary(facts);
      if (this.ai.generateInningsSummary && this.ai.isConfigured()) {
        const allowed = this.options.quotaStore
          ? (await this.options.quotaStore.tryReserve("innings_summary")).allowed
          : this.options.quotaManager
            ? this.options.quotaManager.canRequest("innings_summary").allowed
            : true;

        if (allowed) {
          if (!this.options.quotaStore) this.options.quotaManager?.recordAttempt("innings_summary");
          try {
            output = await this.ai.generateInningsSummary(facts);
            if (!this.options.quotaStore) this.options.quotaManager?.recordSuccess();
          } catch (err) {
            const classified = classifyGeminiError(err);
            if (this.options.quotaStore) {
              await this.options.quotaStore.recordFailure(classified, err instanceof Error ? err.message : String(err));
            } else {
              this.options.quotaManager?.recordFailure(classified, err instanceof Error ? err.message : String(err));
            }
          }
        }
      }
      await this.repo.saveInningsSummary({
        matchId,
        cycleNumber,
        inningsNumber,
        summary: output.summary,
        highlights: output.highlights,
        source: output.source,
      });
      this.logger.info(
        { matchId, cycleNumber, inningsNumber, source: output.source },
        "Innings summary persisted",
      );
    } catch (err) {
      this.logger.warn({ err, matchId, cycleNumber, inningsNumber }, "Innings summary failed");
    }
  }
}
