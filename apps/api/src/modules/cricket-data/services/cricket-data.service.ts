import type { KrikbuzzRepository } from "../../../repositories/types.js";
import type { AppLogger } from "../../../utils/logger.js";
import type {
  NormalizedMatchScorecard,
  NormalizedMatchSummary,
  ProviderResult,
} from "../models/normalized-cricket-data.js";
import type { CricketDataProvider } from "../providers/cricket-data.provider.js";
import type { CricketDataCacheService } from "./cricket-data-cache.service.js";
import type { CricketDataQuotaService, QuotaStatusSnapshot } from "./cricket-data-quota.service.js";
import type { CricketDataSyncService, SyncSummary } from "./cricket-data-sync.service.js";

export interface CricketDataStatusResponse {
  enabled: boolean;
  configured: boolean;
  pollingEnabled: boolean;
  provider: string;
  intervalsMs: {
    live: number;
    upcoming: number;
    recent: number;
  };
  cacheEntries: number;
  lastCacheRefreshAt: string | null;
  quota: QuotaStatusSnapshot;
}

export interface CompetitionCoverageRow {
  competition: string;
  formats: string[];
  liveCount: number;
  upcomingCount: number;
  completedCount: number;
  bbbEnabledCount: number;
  hasSquadCount: number;
}

export class CricketDataService {
  constructor(
    private readonly provider: CricketDataProvider,
    private readonly cache: CricketDataCacheService,
    private readonly quota: CricketDataQuotaService,
    private readonly sync: CricketDataSyncService,
    private readonly repo: KrikbuzzRepository,
    private readonly logger: AppLogger,
    private readonly config: {
      enabled: boolean;
      pollingEnabled: boolean;
      liveRefreshMs: number;
      upcomingRefreshMs: number;
      recentRefreshMs: number;
    },
  ) {}

  private async fetchWithCacheAndQuota<T>(
    cacheKey: string,
    ttlMs: number,
    fetcher: () => Promise<ProviderResult<T>>,
    forceRefresh = false,
    cost = 1,
  ): Promise<ProviderResult<T>> {
    if (!forceRefresh) {
      const fresh = this.cache.getFresh<T>(cacheKey);
      if (fresh) {
        return {
          data: fresh.value,
          meta: {
            provider: this.provider.name,
            endpoint: cacheKey,
            fetchedAt: fresh.fetchedAt,
            fromCache: true,
            stale: false,
          },
        };
      }
    }

    const allowance = this.quota.canRequest(cost);
    if (!allowance.allowed) {
      const stale = this.cache.getStale<T>(cacheKey);
      if (stale) {
        return {
          data: stale.value,
          meta: {
            provider: this.provider.name,
            endpoint: cacheKey,
            fetchedAt: stale.fetchedAt,
            fromCache: true,
            stale: true,
          },
        };
      }
      throw new Error(allowance.reason ?? "Provider quota unavailable and no cache present.");
    }

    return this.cache.dedupe(cacheKey, async () => {
      this.quota.recordAttempt(cost);
      try {
        const result = await fetcher();
        this.quota.recordSuccess(result.meta.quota);
        this.cache.set(cacheKey, result.data, ttlMs);
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.quota.recordFailure(msg);
        const stale = this.cache.getStale<T>(cacheKey);
        if (stale) {
          this.logger.warn({ cacheKey, err: msg }, "Returning stale cricket data after provider error");
          return {
            data: stale.value,
            meta: {
              provider: this.provider.name,
              endpoint: cacheKey,
              fetchedAt: stale.fetchedAt,
              fromCache: true,
              stale: true,
            },
          };
        }
        throw err;
      }
    });
  }

  async syncCurrentMatches(forceRefresh = false): Promise<SyncSummary | null> {
    if (!this.config.enabled || !this.provider.isConfigured()) return null;
    const result = await this.fetchWithCacheAndQuota<NormalizedMatchSummary[]>(
      "currentMatches",
      this.config.liveRefreshMs,
      () => this.provider.getLiveMatches(),
      forceRefresh,
    );
    return this.sync.persistMatches(result.data);
  }

  async syncUpcomingMatches(forceRefresh = false): Promise<SyncSummary | null> {
    if (!this.config.enabled || !this.provider.isConfigured()) return null;
    const result = await this.fetchWithCacheAndQuota<NormalizedMatchSummary[]>(
      "upcomingMatches",
      this.config.upcomingRefreshMs,
      () => this.provider.getUpcomingMatches(),
      forceRefresh,
    );
    return this.sync.persistMatches(result.data);
  }

  async getMatchScorecard(externalMatchId: string): Promise<ProviderResult<NormalizedMatchScorecard | null>> {
    // Verified live: /match_scorecard consumes 10 hits on the CricAPI v1 free tier.
    return this.fetchWithCacheAndQuota(
      `scorecard:${externalMatchId}`,
      this.config.liveRefreshMs,
      () => this.provider.getMatchScorecard(externalMatchId),
      false,
      10,
    );
  }

  getStatus(): CricketDataStatusResponse {
    return {
      enabled: this.config.enabled,
      configured: this.provider.isConfigured(),
      pollingEnabled: this.config.pollingEnabled,
      provider: this.provider.name,
      intervalsMs: {
        live: this.config.liveRefreshMs,
        upcoming: this.config.upcomingRefreshMs,
        recent: this.config.recentRefreshMs,
      },
      cacheEntries: this.cache.size(),
      lastCacheRefreshAt: this.cache.getLastFetchedAt(),
      quota: this.quota.getStatus(),
    };
  }

  async getCoverageReport(): Promise<{
    provider: string;
    totalProviderMatches: number;
    competitions: CompetitionCoverageRow[];
    limitations: string[];
  }> {
    const all = await this.repo.listMatches();
    const providerMatches = all.filter((m) => m.source === "provider_live");
    const byComp = new Map<
      string,
      {
        formats: Set<string>;
        liveCount: number;
        upcomingCount: number;
        completedCount: number;
        bbbEnabledCount: number;
        hasSquadCount: number;
      }
    >();

    for (const m of providerMatches) {
      const entry = byComp.get(m.series) ?? {
        formats: new Set<string>(),
        liveCount: 0,
        upcomingCount: 0,
        completedCount: 0,
        bbbEnabledCount: 0,
        hasSquadCount: 0,
      };
      entry.formats.add(m.format);
      if (m.status === "live" || m.status === "innings_break") entry.liveCount += 1;
      else if (m.status === "upcoming") entry.upcomingCount += 1;
      else if (m.status === "completed") entry.completedCount += 1;
      if (m.bbbEnabled) entry.bbbEnabledCount += 1;
      if (m.hasSquad) entry.hasSquadCount += 1;
      byComp.set(m.series, entry);
    }

    const competitions: CompetitionCoverageRow[] = [...byComp.entries()].map(
      ([competition, stat]) => ({
        competition,
        formats: [...stat.formats].sort(),
        liveCount: stat.liveCount,
        upcomingCount: stat.upcomingCount,
        completedCount: stat.completedCount,
        bbbEnabledCount: stat.bbbEnabledCount,
        hasSquadCount: stat.hasSquadCount,
      }),
    );

    return {
      provider: this.provider.name,
      totalProviderMatches: providerMatches.length,
      competitions,
      limitations: [
        "Free CricAPI tier enforces a daily request limit (100 hits/day observed).",
        "Ball-by-ball coverage (bbbEnabled) is not available for every match on the free tier.",
        "Local college, district, and club tournaments require the separate manual scoring source.",
        "Next-over predictions are disabled for provider matches lacking reliable ball-by-ball feeds.",
      ],
    };
  }
}
