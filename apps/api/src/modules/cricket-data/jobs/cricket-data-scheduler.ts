import type { AppLogger } from "../../../utils/logger.js";
import type { CricketDataService } from "../services/cricket-data.service.js";

export class CricketDataScheduler {
  private liveTimer: NodeJS.Timeout | null = null;
  private upcomingTimer: NodeJS.Timeout | null = null;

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

    this.logger.info(
      { liveMs: this.intervals.liveMs, upcomingMs: this.intervals.upcomingMs },
      "Starting conservative CricketData polling scheduler",
    );

    // Initial sync: currentMatches + upcoming fixtures (conservative cap of 2 pages).
    void this.service
      .syncCurrentMatches(false)
      .then(() => this.service.syncUpcomingMatches(false))
      .catch((err: unknown) => {
        this.logger.warn(
          { err: err instanceof Error ? err.message : String(err) },
          "Initial CricketData fixture sync failed",
        );
      });

    this.liveTimer = setInterval(() => {
      void this.service.syncCurrentMatches(false).catch((err: unknown) => {
        this.logger.warn(
          { err: err instanceof Error ? err.message : String(err) },
          "Scheduled CricketData currentMatches sync failed",
        );
      });
    }, this.intervals.liveMs);
    this.liveTimer.unref();

    this.upcomingTimer = setInterval(() => {
      void this.service.syncUpcomingMatches(false).catch((err: unknown) => {
        this.logger.warn(
          { err: err instanceof Error ? err.message : String(err) },
          "Scheduled CricketData upcomingMatches sync failed",
        );
      });
    }, this.intervals.upcomingMs);
    this.upcomingTimer.unref();
  }

  stop(): void {
    if (this.liveTimer) clearInterval(this.liveTimer);
    if (this.upcomingTimer) clearInterval(this.upcomingTimer);
    this.liveTimer = null;
    this.upcomingTimer = null;
  }
}
