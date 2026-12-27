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
import {
  computePacedIntervalMs,
  type RedisCricketQuotaStore,
} from "./redis-cricket-quota.store.js";

export interface LastSyncDiagnostics {
  lastSyncStartedAt: string | null;
  lastSyncCompletedAt: string | null;
  lastSuccessfulSyncAt: string | null;
  syncComplete: boolean;
  paginationCompleteUnconfirmed: boolean;
  pagesRequested: number;
  rowsReceived: number;
  providerTotalRows: number | null;
  upserted: number;
  computedAdaptiveIntervalMs: number;
}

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
  lastSync: LastSyncDiagnostics;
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

export function computeAdaptiveRefreshIntervalMs(
  usableDailyHits: number,
  expectedPagesPerFullSync: number,
  minIntervalMs = 15 * 60_000,
): number {
  const pages = Math.max(1, expectedPagesPerFullSync);
  if (usableDailyHits <= 0) return 24 * 60 * 60_000;
  const maxFullSyncsPerDay = Math.max(1, Math.floor(usableDailyHits / pages));
  const rawMs = Math.ceil((24 * 60 * 60_000) / maxFullSyncsPerDay);
  return Math.max(minIntervalMs, rawMs);
}

export class CricketDataService {
  private lastSync: LastSyncDiagnostics = {
    lastSyncStartedAt: null,
    lastSyncCompletedAt: null,
    lastSuccessfulSyncAt: null,
    syncComplete: false,
    paginationCompleteUnconfirmed: false,
    pagesRequested: 0,
    rowsReceived: 0,
    providerTotalRows: null,
    upserted: 0,
    computedAdaptiveIntervalMs: 60 * 60_000,
  };
  private readonly syncInFlight = new Set<string>();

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
      sharedQuota?: RedisCricketQuotaStore;
    },
  ) {}

  private async reserveQuota(cost: number): Promise<{ allowed: boolean; reason?: string }> {
    if (this.config.sharedQuota) {
      return this.config.sharedQuota.tryReserve(cost);
    }
    const allowance = this.quota.canRequest(cost);
    if (allowance.allowed) this.quota.recordAttempt(cost);
    return allowance;
  }

  private async recordQuotaSuccess(quota?: { hitsToday?: number; hitsLimit?: number }): Promise<void> {
    this.quota.recordSuccess(quota);
    if (this.config.sharedQuota) {
      await this.config.sharedQuota.recordSuccess(quota);
    }
  }

  private async recordQuotaFailure(safeMessage: string): Promise<void> {
    const isRateLimit = /429|quota|rate limit|hits|limit/i.test(safeMessage);
    this.quota.recordFailure(safeMessage);
    if (this.config.sharedQuota) {
      await this.config.sharedQuota.recordFailure(safeMessage, isRateLimit);
    }
  }

  async getNextPacedDelayMs(kind: "live" | "upcoming"): Promise<number> {
    const snap = this.config.sharedQuota
      ? await this.config.sharedQuota.getStatus()
      : this.quota.getStatus();
    const minIntervalMs =
      kind === "live" ? this.config.liveRefreshMs : this.config.upcomingRefreshMs;
    const estimatedCostPerSync =
      kind === "live" ? Math.max(1, this.lastSync.pagesRequested || 2) : 2;
    return computePacedIntervalMs({
      remainingBudget: snap.estimatedRemaining,
      usableDailyLimit: snap.usableDailyLimit,
      estimatedCostPerSync,
      minIntervalMs,
    });
  }

  async acquireSchedulerLock(holderId: string, ttlMs: number): Promise<boolean> {
    if (!this.config.sharedQuota) return true;
    return this.config.sharedQuota.acquireSchedulerLock(holderId, ttlMs);
  }

  async releaseSchedulerLock(holderId: string): Promise<void> {
    if (!this.config.sharedQuota) return;
    await this.config.sharedQuota.releaseSchedulerLock(holderId);
  }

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

    if (cost > 0) {
      const allowance = await this.reserveQuota(cost);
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
    }

    return this.cache.dedupe(cacheKey, async () => {
      try {
        const result = await fetcher();
        await this.recordQuotaSuccess(result.meta.quota);
        this.cache.set(cacheKey, result.data, ttlMs);
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        await this.recordQuotaFailure(msg);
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
    if (this.syncInFlight.has("currentMatches")) {
      this.logger.debug("Skipping overlapping currentMatches sync");
      return null;
    }
    this.syncInFlight.add("currentMatches");
    const startedAt = new Date().toISOString();
    let pagesCharged = 0;

    try {
      const result = await this.fetchWithCacheAndQuota<NormalizedMatchSummary[]>(
        "currentMatches",
        this.config.liveRefreshMs,
        () =>
          this.provider.getLiveMatches(async () => {
            const check = await this.reserveQuota(1);
            if (!check.allowed) {
              throw new Error(check.reason ?? "Daily quota reserve reached mid-pagination.");
            }
            pagesCharged += 1;
          }),
        forceRefresh,
        // Every page (including page 1) reserves atomically BEFORE its HTTP request — zero double-reservation.
        0,
      );
      const summary = await this.sync.persistMatches(result.data);
      const completedAt = new Date().toISOString();
      const pagesRequested = result.meta.pagesRequested ?? pagesCharged;
      const quotaSnap = this.quota.getStatus();
      const adaptiveMs = computeAdaptiveRefreshIntervalMs(
        quotaSnap.usableDailyLimit,
        Math.max(pagesRequested, 1),
      );
      this.lastSync = {
        lastSyncStartedAt: startedAt,
        lastSyncCompletedAt: completedAt,
        lastSuccessfulSyncAt: result.meta.stale ? this.lastSync.lastSuccessfulSyncAt : completedAt,
        syncComplete: Boolean(result.meta.syncComplete && !result.meta.stale),
        paginationCompleteUnconfirmed: Boolean(result.meta.paginationCompleteUnconfirmed),
        pagesRequested,
        rowsReceived: result.meta.rowsReceived ?? result.data.length,
        providerTotalRows: result.meta.providerTotalRows ?? null,
        upserted: summary.upserted,
        computedAdaptiveIntervalMs: adaptiveMs,
      };
      return summary;
    } finally {
      this.syncInFlight.delete("currentMatches");
    }
  }

  async syncUpcomingMatches(forceRefresh = false): Promise<SyncSummary | null> {
    if (!this.config.enabled || !this.provider.isConfigured()) return null;
    if (this.syncInFlight.has("upcomingMatches")) {
      this.logger.debug("Skipping overlapping upcomingMatches sync");
      return null;
    }
    this.syncInFlight.add("upcomingMatches");
    try {
      const result = await this.fetchWithCacheAndQuota<NormalizedMatchSummary[]>(
        "upcomingMatches",
        this.config.upcomingRefreshMs,
        () =>
          this.provider.getUpcomingMatches(async () => {
            const check = await this.reserveQuota(1);
            if (!check.allowed) {
              throw new Error(check.reason ?? "Daily quota reserve reached mid-pagination.");
            }
          }),
        forceRefresh,
        // Every page (including page 1) reserves atomically BEFORE its HTTP request — zero double-reservation.
        0,
      );
      return this.sync.persistMatches(result.data);
    } finally {
      this.syncInFlight.delete("upcomingMatches");
    }
  }

  /**
   * Read-only cache lookup used by Ask Match so questions never trigger a 10-hit provider fetch.
   */
  getCachedScorecard(externalMatchId: string): NormalizedMatchScorecard | null {
    const fresh = this.cache.getFresh<NormalizedMatchScorecard | null>(
      `scorecard:${externalMatchId}`,
    );
    if (fresh) return fresh.value;
    const stale = this.cache.getStale<NormalizedMatchScorecard | null>(
      `scorecard:${externalMatchId}`,
    );
    return stale ? stale.value : null;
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
      lastSync: this.lastSync,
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
