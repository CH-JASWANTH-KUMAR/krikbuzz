import { randomUUID } from "node:crypto";
import type { AppLogger } from "../../../utils/logger.js";
import type { CricketDataService } from "../services/cricket-data.service.js";

/**
 * Single adaptive, quota-paced CricketData scheduler.
 * - Acquires a shared Redis lease so only one API instance polls at a time.
 * - Prioritizes active live match updates before upcoming fixture discovery.
 * - Recalculates its next delay dynamically from remaining rolling 24h budget.
 */
export class CricketDataScheduler {
  private liveTimer: NodeJS.Timeout | null = null;
  private upcomingTimer: NodeJS.Timeout | null = null;
  private stopped = false;
  private readonly holderId = randomUUID();

  constructor(
    private readonly service: CricketDataService,
    private readonly logger: AppLogger,
    private readonly intervals: { liveMs: number; upcomingMs: number },
  ) {}

  start(): void {
    const status = this.service.getStatus();
    if (!status.enabled || !status.configured || !status.pollingEnabled) {
      this.logger.info(
        {
          enabled: status.enabled,
          configured: status.configured,
          pollingEnabled: status.pollingEnabled,
        },
        "External cricket data polling scheduler inactive",
      );
      return;
    }

    this.stopped = false;
    this.logger.info(
      { liveMs: this.intervals.liveMs, upcomingMs: this.intervals.upcomingMs },
      "Starting adaptive quota-paced CricketData scheduler",
    );

    // Bounded initial sync: live discovery first, then upcoming fixtures.
    void this.runWithLock("initial", 60_000, async () => {
      await this.service.syncCurrentMatches(false);
      await this.service.syncUpcomingMatches(false);
    }).finally(() => {
      void this.scheduleNextLive();
      void this.scheduleNextUpcoming();
    });
  }

  private async runWithLock(
    kind: string,
    ttlMs: number,
    fn: () => Promise<void>,
  ): Promise<void> {
    if (this.stopped) return;
    const acquired = await this.service.acquireSchedulerLock(this.holderId, ttlMs);
    if (!acquired) {
      this.logger.debug({ kind }, "Skipping CricketData sync — scheduler lock held by another instance");
      return;
    }
    try {
      await fn();
    } catch (err: unknown) {
      this.logger.warn(
        { kind, err: err instanceof Error ? err.message : String(err) },
        "Scheduled CricketData sync failed — retaining cached fixtures",
      );
    }
  }

  private async scheduleNextLive(): Promise<void> {
    if (this.stopped) return;
    const delayMs = await this.service
      .getNextPacedDelayMs("live")
      .catch(() => this.intervals.liveMs);
    if (this.stopped) return;
    this.liveTimer = setTimeout(() => {
      void this.runWithLock("live", Math.max(60_000, delayMs), async () => {
        await this.service.syncCurrentMatches(false);
      }).finally(() => {
        void this.scheduleNextLive();
      });
    }, delayMs);
    this.liveTimer.unref();
  }

  private async scheduleNextUpcoming(): Promise<void> {
    if (this.stopped) return;
    const delayMs = await this.service
      .getNextPacedDelayMs("upcoming")
      .catch(() => this.intervals.upcomingMs);
    if (this.stopped) return;
    this.upcomingTimer = setTimeout(() => {
      void this.runWithLock("upcoming", Math.max(120_000, delayMs), async () => {
        await this.service.syncUpcomingMatches(false);
      }).finally(() => {
        void this.scheduleNextUpcoming();
      });
    }, delayMs);
    this.upcomingTimer.unref();
  }

  stop(): void {
    this.stopped = true;
    if (this.liveTimer) clearTimeout(this.liveTimer);
    if (this.upcomingTimer) clearTimeout(this.upcomingTimer);
    this.liveTimer = null;
    this.upcomingTimer = null;
    void this.service.releaseSchedulerLock(this.holderId).catch(() => {});
  }
}
