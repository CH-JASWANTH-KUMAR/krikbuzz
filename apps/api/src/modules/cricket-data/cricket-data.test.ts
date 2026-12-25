import { describe, expect, it, vi } from "vitest";
import { redactSecret } from "./models/normalized-cricket-data.js";
import { parseCricApiBalls } from "./parsers/ball.parser.js";
import { parseCricApiMatchList } from "./parsers/match.parser.js";
import { parseCricApiScorecard } from "./parsers/scorecard.parser.js";
import { CricketDataOrgProvider, CricketProviderError } from "./providers/cricketapi.provider.js";
import { CricketDataCacheService } from "./services/cricket-data-cache.service.js";
import { CricketDataQuotaService } from "./services/cricket-data-quota.service.js";
import { CricketDataSyncService } from "./services/cricket-data-sync.service.js";
import { InMemoryRepository } from "../../repositories/memory.js";
import { createLogger } from "../../utils/logger.js";

const SANITIZED_MATCH_LIST = [
  {
    id: "3ea967bb-e850-4e54-a8c7-8cd654e3af1d",
    name: "Thailand vs Philippines, Final, Thailand T20I Tri-Series, 2026",
    matchType: "t20",
    status: "Thailand won by 20 runs",
    venue: "Terdthai Cricket Ground, Bangkok",
    date: "2026-12-21",
    dateTimeGMT: "2026-12-21T06:30:00",
    teams: ["Thailand", "Philippines"],
    teamInfo: [
      { name: "Philippines", shortname: "PHL", img: "https://g.cricapi.com/iapi/70.webp" },
      { name: "Thailand", shortname: "THAI", img: "https://g.cricapi.com/iapi/661.webp" },
    ],
    score: [
      { r: 152, w: 7, o: 20, inning: "Thailand Inning 1" },
      { r: 132, w: 8, o: 20, inning: "Philippines Inning 1" },
    ],
    series_id: "998d30cf-78b2-4b71-9ca0-c26357ca6fe5",
    bbbEnabled: false,
    hasSquad: true,
    matchStarted: true,
    matchEnded: true,
  },
  {
    id: "upcoming-match-1",
    name: "India vs Australia, 1st T20I, Border-Gavaskar T20 Series, 2026",
    matchType: "t20",
    status: "Match not started",
    venue: "Wankhede Stadium, Mumbai",
    dateTimeGMT: "2026-12-25T13:30:00",
    teams: ["India", "Australia"],
    bbbEnabled: true,
    hasSquad: false,
    matchStarted: false,
    matchEnded: false,
  },
];

describe("CricketData parsers", () => {
  it("normalizes live/completed/upcoming matches and handles missing optional fields", () => {
    const parsed = parseCricApiMatchList(SANITIZED_MATCH_LIST);
    expect(parsed).toHaveLength(2);

    expect(parsed[0]).toMatchObject({
      provider: "cricketdata",
      externalMatchId: "3ea967bb-e850-4e54-a8c7-8cd654e3af1d",
      internalId: "cricketdata_3ea967bb-e850-4e54-a8c7-8cd654e3af1d",
      series: "Thailand T20I Tri-Series, 2026",
      format: "T20",
      status: "completed",
      bbbEnabled: false,
      hasSquad: true,
    });
    expect(parsed[0]?.teamA.code).toBe("THAI");
    expect(parsed[0]?.scores[0]).toMatchObject({ runs: 152, wickets: 7, overs: 20 });

    expect(parsed[1]).toMatchObject({
      status: "upcoming",
      teamA: { name: "India", code: "IND" },
      teamB: { name: "Australia", code: "AUS" },
      bbbEnabled: true,
      hasSquad: false,
    });
  });

  it("classifies active-score match with stale matchStarted=false as live and keeps double-headers", () => {
    const parsed = parseCricApiMatchList([
      {
        id: "be888eef-e0b8-49c5-b0f5-807257e312b7",
        name: "Sri Lanka Women vs Australia Women, 1st ODI",
        matchType: "odi",
        status: "Match reduced to 45 overs due to rain - Australia Women opt to bowl",
        venue: "Rangiri Dambulla International Stadium, Dambulla",
        teams: ["Sri Lanka Women", "Australia Women"],
        score: [{ r: 92, w: 5, o: 21, inning: "Sri Lanka Women Inning 1" }],
        matchStarted: false,
        matchEnded: false,
      },
      {
        id: "05496aef-1289-4484-a2b4-852c6488cbdd",
        name: "Indonesia Women vs Philippines Women, 1st T20I",
        matchType: "t20",
        status: "Match not started",
        venue: "Udayana Cricket Ground, Bali",
        dateTimeGMT: "2026-12-29T01:30:00",
        teams: ["Indonesia Women", "Philippines Women"],
        score: [],
        matchStarted: false,
        matchEnded: false,
      },
      {
        id: "7736f574-625f-4ef6-91ef-e5e120927384",
        name: "Indonesia Women vs Philippines Women, 2nd T20I",
        matchType: "t20",
        status: "Match not started",
        venue: "Udayana Cricket Ground, Bali",
        dateTimeGMT: "2026-12-29T06:00:00",
        teams: ["Indonesia Women", "Philippines Women"],
        score: [],
        matchStarted: false,
        matchEnded: false,
      },
      {
        id: "abandoned-1",
        name: "Team X vs Team Y, 1st T20I",
        matchType: "t20",
        status: "Match abandoned due to rain",
        teams: ["Team X", "Team Y"],
        matchStarted: false,
        matchEnded: false,
      },
      {
        id: "delayed-1",
        name: "Team P vs Team Q, 1st ODI",
        matchType: "odi",
        status: "Rain delay - play interrupted",
        teams: ["Team P", "Team Q"],
        score: [{ r: 40, w: 1, o: 9, inning: "Team P Inning 1" }],
        matchStarted: true,
        matchEnded: false,
      },
    ]);

    expect(parsed).toHaveLength(5);
    expect(parsed[0]?.status).toBe("live");
    expect(parsed[1]?.status).toBe("upcoming");
    expect(parsed[2]?.status).toBe("upcoming");
    expect(parsed[3]?.status).toBe("completed");
    expect(parsed[4]?.status).toBe("innings_break");
  });

  it("parses scorecards safely", () => {
    const sc = parseCricApiScorecard(
      {
        id: "m-1",
        status: "Live",
        score: [{ r: 45, w: 1, o: 5.2, inning: "India Inning 1" }],
        scorecard: [
          {
            inning: "India Inning 1",
            batting: [{ batsman: { name: "V. Kohli" }, r: 28, b: 19, "4s": 3, "6s": 1, sr: 147.37 }],
            bowling: [{ bowler: { name: "M. Starc" }, o: 2.2, m: 0, r: 18, w: 1, eco: 7.71 }],
            extras: { r: 3 },
          },
        ],
      },
      "m-1",
    );
    expect(sc?.innings[0]?.batting[0]?.playerName).toBe("V. Kohli");
    expect(sc?.innings[0]?.bowling[0]?.wickets).toBe(1);
    expect(sc?.innings[0]?.extras).toBe(3);
  });

  it("parses ball-by-ball events including wides and wickets", () => {
    const balls = parseCricApiBalls({
      bbb: [
        { inning: 1, over: 0, ball: 1, batsman: { name: "A" }, bowler: { name: "B" }, runs: 4, extras: 0 },
        { inning: 1, over: 0, ball: 2, batsman: { name: "A" }, bowler: { name: "B" }, runs: 0, extras: 1, extraType: "wide" },
        { inning: 1, over: 0, ball: 2, batsman: { name: "A" }, bowler: { name: "B" }, runs: 0, isWicket: true },
      ],
    });
    expect(balls).toHaveLength(3);
    expect(balls[0]?.isLegalDelivery).toBe(true);
    expect(balls[1]?.isLegalDelivery).toBe(false);
    expect(balls[1]?.extraType).toBe("wide");
    expect(balls[2]?.isWicket).toBe(true);
  });
});

describe("CricketDataOrgProvider", () => {
  it("redacts API keys from error messages", () => {
    const secret = "super-secret-cricapi-key-123";
    const msg = redactSecret(`Request failed for https://api.cricapi.com/v1/matches?apikey=${secret}`, secret);
    expect(msg).not.toContain(secret);
    expect(msg).toContain("[REDACTED]");
  });

  it("handles HTTP 401/429 and malformed JSON cleanly", async () => {
    const provider401 = new CricketDataOrgProvider({
      baseUrl: "https://api.cricapi.com/v1",
      apiKey: "bad-key",
      fetchImpl: vi.fn().mockResolvedValue(new Response("unauthorized", { status: 401 })),
    });
    await expect(provider401.getLiveMatches()).rejects.toMatchObject({
      name: "CricketProviderError",
      code: "PROVIDER_AUTH_FAILED",
      statusCode: 401,
    });

    const provider429 = new CricketDataOrgProvider({
      baseUrl: "https://api.cricapi.com/v1",
      apiKey: "key",
      fetchImpl: vi.fn().mockResolvedValue(new Response("rate limited", { status: 429 })),
    });
    await expect(provider429.getLiveMatches()).rejects.toBeInstanceOf(CricketProviderError);

    const providerBadJson = new CricketDataOrgProvider({
      baseUrl: "https://api.cricapi.com/v1",
      apiKey: "key",
      fetchImpl: vi.fn().mockResolvedValue(new Response("{not-json", { status: 200 })),
    });
    await expect(providerBadJson.getLiveMatches()).rejects.toMatchObject({
      code: "PROVIDER_MALFORMED_JSON",
    });
  });

  it("parses a successful live matches call with quota info", async () => {
    const provider = new CricketDataOrgProvider({
      baseUrl: "https://api.cricapi.com/v1",
      apiKey: "key",
      fetchImpl: vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            status: "success",
            data: SANITIZED_MATCH_LIST,
            info: { hitsToday: 2, hitsLimit: 100 },
          }),
          { status: 200 },
        ),
      ),
    });
    const res = await provider.getLiveMatches();
    expect(res.data).toHaveLength(2);
    expect(res.meta.quota?.hitsToday).toBe(2);
    expect(res.meta.quota?.hitsLimit).toBe(100);
  });
});

describe("Quota, cache, and idempotent sync", () => {
  it("enforces daily hard limit minus reserve hits and backs off after failures", () => {
    let now = 1_700_000_000_000;
    const quota = new CricketDataQuotaService("cricketdata", 10, 2, () => now);
    expect(quota.canRequest().allowed).toBe(true);

    for (let i = 0; i < 8; i += 1) quota.recordAttempt();
    expect(quota.canRequest().allowed).toBe(false);
    expect(quota.getStatus().quotaExhausted).toBe(true);

    const backoffQuota = new CricketDataQuotaService("cricketdata", 100, 20, () => now);
    backoffQuota.recordFailure("timeout");
    expect(backoffQuota.canRequest().allowed).toBe(false);
    now += 60_000;
    expect(backoffQuota.canRequest().allowed).toBe(true);
  });

  it("deduplicates concurrent in-flight requests and preserves stale cache", async () => {
    let now = 1_700_000_000_000;
    const cache = new CricketDataCacheService(() => now);
    let calls = 0;
    const loader = async () => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 15));
      return "payload";
    };
    const [a, b] = await Promise.all([cache.dedupe("k", loader), cache.dedupe("k", loader)]);
    expect(a).toBe("payload");
    expect(b).toBe("payload");
    expect(calls).toBe(1);

    cache.set("k", "payload", 1000);
    now += 5000;
    expect(cache.getFresh("k")).toBeNull();
    expect(cache.getStale("k")?.value).toBe("payload");
  });

  it("upserts provider matches idempotently without touching the demo match", async () => {
    const repo = new InMemoryRepository();
    const sync = new CricketDataSyncService(repo, undefined, createLogger("test"));
    const parsed = parseCricApiMatchList(SANITIZED_MATCH_LIST);

    await sync.persistMatches(parsed);
    await sync.persistMatches(parsed);

    const all = await repo.listMatches();
    expect(all.find((m) => m.id === "demo")?.source).toBe("simulated");
    const external = all.filter((m) => m.source === "provider_live");
    expect(external).toHaveLength(2);
  });

  it("paginates multi-page /currentMatches responses and deduplicates by external id", async () => {
    const makePage = (offset: number, count: number, totalRows: number) =>
      new Response(
        JSON.stringify({
          status: "success",
          info: { offsetRows: offset, totalRows, hitsToday: offset / 25 + 1, hitsLimit: 100 },
          data: Array.from({ length: count }, (_, i) => ({
            id: `ext-${offset + i}`,
            name: `Team A vs Team B, Match ${offset + i}, Series 2026`,
            matchType: "t20",
            status: "Match ended",
            teams: ["Team A", "Team B"],
            matchStarted: true,
            matchEnded: true,
          })),
        }),
        { status: 200 },
      );

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makePage(0, 25, 59))
      .mockResolvedValueOnce(makePage(25, 25, 59))
      .mockResolvedValueOnce(makePage(50, 9, 59));

    const provider = new CricketDataOrgProvider({
      baseUrl: "https://api.cricapi.com/v1",
      apiKey: "key",
      fetchImpl: fetchMock,
    });
    const res = await provider.getLiveMatches();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(res.data).toHaveLength(59);
  });

  it("enforces weighted hit costs for expensive detail endpoints", () => {
    const quota = new CricketDataQuotaService("cricketdata", 30, 20);
    // Usable limit = 10
    expect(quota.canRequest(10).allowed).toBe(true);
    quota.recordAttempt(5);
    expect(quota.canRequest(10).allowed).toBe(false);
    expect(quota.canRequest(1).allowed).toBe(true);
  });

  it("normalizes abandoned, cancelled, no result, and innings break statuses accurately", () => {
    const parsed = parseCricApiMatchList([
      { id: "a", name: "A vs B", status: "Match abandoned due to rain", matchStarted: true, matchEnded: false },
      { id: "b", name: "C vs D", status: "Match cancelled", matchStarted: false, matchEnded: false },
      { id: "c", name: "E vs F", status: "No result", matchStarted: true, matchEnded: false },
      { id: "d", name: "G vs H", status: "Innings Break", matchStarted: true, matchEnded: false },
    ]);
    expect(parsed.map((m) => m.status)).toEqual([
      "completed",
      "completed",
      "completed",
      "innings_break",
    ]);
  });
});
