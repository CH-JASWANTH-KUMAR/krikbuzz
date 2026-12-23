import { randomUUID } from "node:crypto";
import type { AiProvider } from "../ai/provider.js";
import {
  deriveInningsScore,
  isInningsComplete,
  type DeliveryInput,
  type PersistedBall,
} from "../matches/scoring.js";
import type { KrikbuzzRepository } from "../../repositories/types.js";
import type { AppLogger } from "../../utils/logger.js";
import type { MatchWebSocketHub } from "../../websocket/hub.js";

const DEMO_BATTERS = ["R. Menon", "S. Verma", "K. Rao", "H. Gill", "A. Kapoor", "N. Fernando"];
const DEMO_BOWLERS = ["T. Iqbal", "M. Curran", "A. Reed", "V. Das"];

const OUTCOMES: Array<{
  runsBatter: number;
  runsExtras: number;
  extraType: DeliveryInput["extraType"];
  isWicket: boolean;
  wicketType?: string;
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

  constructor(
    private readonly repo: KrikbuzzRepository,
    private readonly hub: MatchWebSocketHub,
    private readonly ai: AiProvider,
    private readonly logger: AppLogger,
    private readonly intervalMs = 3000,
  ) {}

  start(matchId = "demo"): void {
    if (this.timer) return;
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
    const currentInningsNum: 1 | 2 = match.currentInnings === 2 ? 2 : 1;
    const currentScore = deriveInningsScore(existingBalls, currentInningsNum);

    const completion = isInningsComplete({
      inningsNumber: currentInningsNum,
      runs: currentScore.runs,
      wickets: currentScore.wickets,
      legalBalls: currentScore.legalBalls,
      oversPerInnings: match.oversPerInnings,
      target: match.target,
    });

    if (completion.complete) {
      if (currentInningsNum === 1) {
        const target = currentScore.runs + 1;
        match = await this.repo.updateMatchState(matchId, {
          currentInnings: 2,
          target,
          status: "live",
        });
        this.hub.broadcastJson(matchId, {
          type: "match.state",
          matchId,
          status: "live",
          currentInnings: 2,
          target,
          reason: completion.reason,
        });
        this.logger.info(
          { matchId, target, reason: completion.reason },
          "Innings 1 completed — transitioning to Innings 2",
        );
      } else {
        // Mark match completed when Innings 2 ends — never allow wickets > 10 or overs > limit.
        match = await this.repo.updateMatchState(matchId, {
          status: "completed",
        });
        this.hub.broadcastJson(matchId, {
          type: "match.state",
          matchId,
          status: "completed",
          currentInnings: 2,
          target: match.target,
          reason: completion.reason,
        });
        this.logger.info(
          { matchId, reason: completion.reason },
          "Demo match completed cleanly — halting further deliveries",
        );
        const last = existingBalls[existingBalls.length - 1];
        if (last) return last;
      }
    }

    const activeInnings: 1 | 2 = match.currentInnings === 2 ? 2 : 1;
    const activeScore = deriveInningsScore(existingBalls, activeInnings);
    const rawOutcome = OUTCOMES[this.tickCount % OUTCOMES.length]!;
    // Defensive guard: never emit a wicket if this innings is already at 10 wickets.
    const outcome =
      rawOutcome.isWicket && activeScore.wickets >= 10
        ? { runsBatter: 0, runsExtras: 0, extraType: "none" as const, isWicket: false }
        : rawOutcome;

    const batter = DEMO_BATTERS[this.tickCount % DEMO_BATTERS.length]!;
    const bowler = DEMO_BOWLERS[Math.floor(this.tickCount / 6) % DEMO_BOWLERS.length]!;
    this.tickCount += 1;

    const { ball } = await this.repo.appendDelivery(matchId, {
      inningsNumber: activeInnings,
      batterName: batter,
      bowlerName: bowler,
      runsBatter: outcome.runsBatter,
      runsExtras: outcome.runsExtras,
      extraType: outcome.extraType,
      isWicket: outcome.isWicket,
      wicketType: outcome.wicketType ?? null,
      dismissedBatter: outcome.isWicket ? batter : null,
    });

    // Lock predictions as soon as the first legal delivery of an over is persisted.
    if (ball.legalBallInOver === 1 && ball.isLegalDelivery) {
      await this.repo.lockPredictionsForOver(matchId, ball.inningsNumber, ball.overNumber);
      this.hub.broadcastJson(matchId, {
        type: "prediction.lock",
        matchId,
        innings: ball.inningsNumber,
        over: ball.overNumber,
      });
    }

    // Broadcast immediately BEFORE async AI commentary so AI never blocks live feed.
    this.hub.broadcastBall(ball);

    // Check if THIS delivery completed the innings (e.g. 10th wicket, final legal ball, or target chased).
    const postBalls = [...existingBalls, ball];
    const postScore = deriveInningsScore(postBalls, activeInnings);
    const postCompletion = isInningsComplete({
      inningsNumber: activeInnings,
      runs: postScore.runs,
      wickets: postScore.wickets,
      legalBalls: postScore.legalBalls,
      oversPerInnings: match.oversPerInnings,
      target: match.target,
    });

    if (postCompletion.complete) {
      if (activeInnings === 1) {
        const target = postScore.runs + 1;
        await this.repo.updateMatchState(matchId, {
          currentInnings: 2,
          target,
          status: "live",
        });
        this.hub.broadcastJson(matchId, {
          type: "match.state",
          matchId,
          status: "live",
          currentInnings: 2,
          target,
          reason: postCompletion.reason,
        });
      } else {
        await this.repo.updateMatchState(matchId, { status: "completed" });
        this.hub.broadcastJson(matchId, {
          type: "match.state",
          matchId,
          status: "completed",
          currentInnings: 2,
          target: match.target,
          reason: postCompletion.reason,
        });
      }
    }

    // If over completed (6th legal ball), settle predictions & broadcast leaderboard.
    if (ball.isLegalDelivery && ball.legalBallInOver === 6) {
      const overRuns = postBalls
        .filter((b) => b.inningsNumber === ball.inningsNumber && b.overNumber === ball.overNumber)
        .reduce((sum, b) => sum + b.totalRuns, 0);
      await this.repo.settlePredictionsForOver(
        matchId,
        ball.inningsNumber,
        ball.overNumber,
        overRuns,
      );
      const leaderboard = await this.repo.getLeaderboard(matchId);
      this.hub.broadcastJson(matchId, {
        type: "leaderboard",
        matchId,
        leaderboard,
      });
    }

    // Non-blocking async AI commentary generation.
    void this.attachCommentaryAsync(ball);

    return ball;
  }

  private async attachCommentaryAsync(ball: PersistedBall): Promise<void> {
    try {
      const line = await this.ai.generateBallCommentary(ball);
      await this.repo.updateBallCommentary(ball.matchId, ball.seq, line);
      this.hub.broadcastJson(ball.matchId, {
        type: "commentary",
        matchId: ball.matchId,
        seq: ball.seq,
        commentary: line,
      });
    } catch (err) {
      this.logger.warn({ err, matchId: ball.matchId, seq: ball.seq }, "Async AI commentary failed");
    }
  }
}
