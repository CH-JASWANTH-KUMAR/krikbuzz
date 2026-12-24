import { describe, expect, it, vi } from "vitest";
import { parseCricApiScorecard } from "../parsers/scorecard.parser.js";
import { buildGroundedMatchContext } from "../../ai/provider.js";
import { CricketDataCacheService } from "./cricket-data-cache.service.js";
import { CricketDataQuotaService } from "./cricket-data-quota.service.js";
import { CricketDataService } from "./cricket-data.service.js";
import { CricketDataSyncService } from "./cricket-data-sync.service.js";
import { InMemoryRepository } from "../../../repositories/memory.js";
import { createLogger } from "../../../utils/logger.js";
import type { CricketDataProvider } from "../providers/cricket-data.provider.js";

describe("Phase 8.11 — Complete scorecard parser, cache & Ask Match", () => {
  it("supports 4-innings Test match scorecards and handles malformed/empty input safely", () => {
    expect(parseCricApiScorecard(null, "test-1")).toBeNull();
    expect(parseCricApiScorecard({}, "test-1")?.innings).toEqual([]);

    const fourInnings = parseCricApiScorecard(
      {
        id: "test-match-4",
        status: "Match drawn",
        score: [
          { r: 300, w: 10, o: 90, inning: "India Inning 1" },
          { r: 280, w: 10, o: 84, inning: "Australia Inning 1" },
          { r: 250, w: 6, o: 75, inning: "India Inning 2" },
          { r: 120, w: 2, o: 40, inning: "Australia Inning 2" },
        ],
        scorecard: [
          { inning: "India Inning 1", batting: [{ batsman: { name: "Batter A" }, r: 110, b: 180, "4s": 12, "6s": 1, sr: 61.1 }] },
          { inning: "Australia Inning 1", bowling: [{ bowler: { name: "Bowler X" }, o: 20, m: 4, r: 60, w: 4, eco: 3.0 }] },
          { inning: "India Inning 2" },
          { inning: "Australia Inning 2" },
        ],
      },
      "test-match-4",
    );

    expect(fourInnings?.innings).toHaveLength(4);
    expect(fourInnings?.hasBattingStats).toBe(true);
    expect(fourInnings?.hasBowlingStats).toBe(true);
    expect(fourInnings?.innings[0]?.runs).toBe(300);
    expect(fourInnings?.innings[3]?.runs).toBe(120);
  });

  it("charges 10 hits on uncached scorecard fetch, reuses cache with 0 hits, and feeds Ask Match", async () => {
    const mockScorecard = {
      provider: "cricketdata",
      externalMatchId: "match-10-hit",
      statusText: "Haryana need 324 runs",
      hasBattingStats: true,
      hasBowlingStats: true,
      innings: [
        {
          inningsLabel: "Services Inning 1",
          runs: 367,
          wickets: 8,
          overs: 50,
          extras: 14,
          batting: [
            { playerName: "Mudda Abhishek Reddy", dismissal: "batting", isNotOut: true, runs: 23, balls: 30, fours: 4, sixes: 0, strikeRate: 76.67 },
          ],
          bowling: [
            { playerName: "Anshul Kamboj", overs: 4, maidens: 1, runs: 25, wickets: 2, economy: 6.25 },
          ],
        },
      ],
      fetchedAt: new Date().toISOString(),
    };

    const getMatchScorecard = vi.fn().mockResolvedValue({
      data: mockScorecard,
      meta: { provider: "cricketdata", endpoint: "/match_scorecard", fetchedAt: new Date().toISOString() },
    });

    const provider = {
      name: "cricketdata",
      isConfigured: () => true,
      getMatchScorecard,
    } as unknown as CricketDataProvider;

    const repo = new InMemoryRepository();
    const logger = createLogger("test");
    const quota = new CricketDataQuotaService("cricketdata", 100, 20);
    const cache = new CricketDataCacheService();
    const sync = new CricketDataSyncService(repo, undefined, logger);
    const service = new CricketDataService(provider, cache, quota, sync, repo, logger, {
      enabled: true,
      pollingEnabled: false,
      liveRefreshMs: 60_000,
      upcomingRefreshMs: 60_000,
      recentRefreshMs: 60_000,
    });

    // First call fetches and charges 10 hits.
    await service.getMatchScorecard("match-10-hit");
    expect(getMatchScorecard).toHaveBeenCalledTimes(1);
    expect(quota.getStatus().hitsUsedToday).toBe(10);

    // Second call uses cache with ZERO extra provider hits.
    await service.getMatchScorecard("match-10-hit");
    expect(getMatchScorecard).toHaveBeenCalledTimes(1);
    expect(quota.getStatus().hitsUsedToday).toBe(10);

    // Read-only cache getter feeds Ask Match cleanly.
    const cached = service.getCachedScorecard("match-10-hit");
    const top = buildGroundedMatchContext("Who is the top scorer?", [], 1, {
      matchContext: {
        matchId: "cricketdata_match-10-hit",
        source: "provider_live",
        currentInnings: 1,
        scorecard: cached,
      },
    });
    expect(top.context?.deterministicAnswer).toContain("Mudda Abhishek Reddy");
    expect(top.context?.deterministicAnswer).toContain("23 runs");

    const bestBowler = buildGroundedMatchContext("Who is the best bowler?", [], 1, {
      matchContext: {
        matchId: "cricketdata_match-10-hit",
        source: "provider_live",
        currentInnings: 1,
        scorecard: cached,
      },
    });
    expect(bestBowler.context?.deterministicAnswer).toContain("Anshul Kamboj");
  });
});
