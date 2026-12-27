import { randomUUID } from "node:crypto";
import { Redis } from "ioredis";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { InMemoryRepository } from "../../../repositories/memory.js";
import { createLogger } from "../../../utils/logger.js";
import { CricketDataOrgProvider } from "../providers/cricketapi.provider.js";
import { CricketDataCacheService } from "./cricket-data-cache.service.js";
import { CricketDataQuotaService } from "./cricket-data-quota.service.js";
import { CricketDataService } from "./cricket-data.service.js";
import { CricketDataSyncService } from "./cricket-data-sync.service.js";
import {
  computePacedIntervalMs,
  RedisCricketQuotaStore,
} from "./redis-cricket-quota.store.js";

const REDIS_URL = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

describe("RedisCricketQuotaStore — multi-instance rolling 24h pacing", () => {
  const redis = new Redis(REDIS_URL);
  const namespaces: string[] = [];

  function makeNamespace() {
    const ns = `test_cdq_${randomUUID().slice(0, 8)}`;
    namespaces.push(ns);
    return ns;
  }

  afterEach(async () => {
    for (const ns of namespaces.splice(0)) {
      const keys = await redis.keys(`krikbuzz:${ns}:*`);
      if (keys.length > 0) await redis.del(...keys);
    }
  });

  afterAll(async () => {
    await redis.quit();
  });

  it("shares rolling 24h reservations atomically across two instances and enforces reserve", async () => {
    const ns = makeNamespace();
    let now = Date.now();
    const storeA = new RedisCricketQuotaStore(redis, "cricketdata", 10, 3, ns, () => now);
    const storeB = new RedisCricketQuotaStore(redis, "cricketdata", 10, 3, ns, () => now);

    // Usable budget = 10 - 3 = 7 hits
    const results = await Promise.all([
      storeA.tryReserve(2),
      storeB.tryReserve(2),
      storeA.tryReserve(2),
      storeB.tryReserve(2),
    ]);
    const allowedCount = results.filter((r) => r.allowed).length;
    expect(allowedCount).toBe(3); // 3 * 2 = 6 <= 7; 4th would be 8 > 7

    const snapB = await storeB.getStatus();
    expect(snapB.hitsUsedToday).toBe(6);
    expect(snapB.estimatedRemaining).toBe(1);
    expect(snapB.reserveHits).toBe(3);

    // Advance 24h + 1s -> rolling window drops old hits automatically
    now += 24 * 60 * 60 * 1000 + 1000;
    const afterRoll = await storeA.getStatus();
    expect(afterRoll.hitsUsedToday).toBe(0);
    expect(afterRoll.estimatedRemaining).toBe(7);
  });

  it("reconciles provider-reported hitsToday/hitsLimit and enforces shared 429 backoff", async () => {
    const ns = makeNamespace();
    const now = Date.now();
    const storeA = new RedisCricketQuotaStore(redis, "cricketdata", 100, 20, ns, () => now);
    const storeB = new RedisCricketQuotaStore(redis, "cricketdata", 100, 20, ns, () => now);

    await storeA.recordSuccess({ hitsToday: 79, hitsLimit: 100 });
    const snapB = await storeB.getStatus();
    expect(snapB.providerHitsToday).toBe(79);
    expect(snapB.estimatedRemaining).toBe(1);

    // Request costing 2 exceeds remaining usable budget (1)
    const blocked = await storeB.tryReserve(2);
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toContain("Rolling 24h quota safeguard");

    // 429 sets shared backoff observed by both instances
    await storeA.recordFailure("HTTP 429 quota reached", true);
    const deniedByBackoff = await storeB.tryReserve(1);
    expect(deniedByBackoff.allowed).toBe(false);
    expect(deniedByBackoff.reason).toContain("backoff active");
  });

  it("coordinates a single active scheduler lock across instances", async () => {
    const ns = makeNamespace();
    const storeA = new RedisCricketQuotaStore(redis, "cricketdata", 100, 20, ns);
    const storeB = new RedisCricketQuotaStore(redis, "cricketdata", 100, 20, ns);

    expect(await storeA.acquireSchedulerLock("inst-a", 10_000)).toBe(true);
    expect(await storeB.acquireSchedulerLock("inst-b", 10_000)).toBe(false);
    expect(await storeA.acquireSchedulerLock("inst-a", 10_000)).toBe(true);

    await storeA.releaseSchedulerLock("inst-a");
    expect(await storeB.acquireSchedulerLock("inst-b", 10_000)).toBe(true);
  });

  it("paces polling intervals conservatively as remaining budget shrinks", () => {
    const plentiful = computePacedIntervalMs({
      remainingBudget: 70,
      usableDailyLimit: 80,
      estimatedCostPerSync: 2,
      minIntervalMs: 15 * 60_000,
    });
    const scarce = computePacedIntervalMs({
      remainingBudget: 10,
      usableDailyLimit: 80,
      estimatedCostPerSync: 2,
      minIntervalMs: 15 * 60_000,
    });
    expect(scarce).toBeGreaterThan(plentiful);

    const exhausted = computePacedIntervalMs({
      remainingBudget: 1,
      usableDailyLimit: 80,
      estimatedCostPerSync: 2,
      minIntervalMs: 15 * 60_000,
      maxIntervalMs: 6 * 60 * 60_000,
    });
    expect(exhausted).toBe(6 * 60 * 60_000);
  });

  it("stops multi-page pagination before requesting any unreserved page and blocks uncached scorecards", async () => {
    const ns = makeNamespace();
    // Hard limit = 5, reserve = 2 -> usable budget = 3 hits.
    const sharedQuota = new RedisCricketQuotaStore(redis, "cricketdata", 5, 2, ns);
    const localQuota = new CricketDataQuotaService("cricketdata", 5, 2);
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      const parsed = new URL(url);
      const offset = Number(parsed.searchParams.get("offset") ?? "0");
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            status: "success",
            info: { totalRows: 250, hitsToday: offset / 25 + 1, hitsLimit: 5 },
            data: Array.from({ length: 25 }, (_, i) => ({
              id: `m-${offset + i}`,
              name: `Team A vs Team B, Match ${offset + i}`,
              matchType: "t20",
              status: "Match not started",
              venue: "Test Ground",
              teams: ["Team A", "Team B"],
              matchStarted: false,
              matchEnded: false,
            })),
          }),
      });
    });

    const provider = new CricketDataOrgProvider({
      baseUrl: "https://api.cricapi.com/v1",
      apiKey: "test-key-never-used-live",
      fetchImpl: fetchMock,
    });
    const repo = new InMemoryRepository();
    const logger = createLogger("test");
    const service = new CricketDataService(
      provider,
      new CricketDataCacheService(),
      localQuota,
      new CricketDataSyncService(repo, undefined, logger),
      repo,
      logger,
      {
        enabled: true,
        pollingEnabled: false,
        liveRefreshMs: 900_000,
        upcomingRefreshMs: 21_600_000,
        recentRefreshMs: 21_600_000,
        sharedQuota,
      },
    );

    // 10-page /currentMatches MUST stop after exactly 3 HTTP requests!
    await expect(service.syncCurrentMatches(true)).rejects.toThrow(/Rolling 24h quota safeguard/);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // Uncached scorecard (cost 10) MUST be rejected without issuing any HTTP request.
    await expect(service.getMatchScorecard("match-xyz")).rejects.toThrow(
      /Rolling 24h quota safeguard|Provider backoff active/,
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // Concurrent upcoming sync also cannot issue any request.
    await expect(service.syncUpcomingMatches(true)).rejects.toThrow(
      /Rolling 24h quota safeguard|Provider backoff active/,
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
