import { describe, expect, it } from "vitest";
import { buildMatchDetailFromApi, cricketOversToLegalBalls } from "@/lib/api/mappers";
import type { ApiBallRecord, ApiMatchRecord } from "@/lib/api/types";

describe("Live API to UI match mapper", () => {
  it("derives innings totals, batters, bowlers, legal overs, and commentary from persisted balls", () => {
    const match: ApiMatchRecord = {
      id: "demo",
      series: "Demo Series",
      venue: "Coastal Stadium",
      format: "T20",
      status: "live",
      teamAName: "Royal Titans",
      teamACode: "RYT",
      teamBName: "Blue Chargers",
      teamBCode: "BLC",
      tossSummary: "BLC chose to bowl",
      currentInnings: 1,
      nextSeq: 4,
      target: null,
      oversPerInnings: 20,
    };

    const balls: ApiBallRecord[] = [
      {
        id: "b1",
        matchId: "demo",
        seq: 1,
        inningsNumber: 1,
        overNumber: 1,
        legalBallInOver: 1,
        isLegalDelivery: true,
        batterName: "A. Kapoor",
        bowlerName: "T. Iqbal",
        runsBatter: 4,
        runsExtras: 0,
        totalRuns: 4,
        extraType: "none",
        isWicket: false,
        wicketType: null,
        dismissedBatter: null,
        commentary: "Cracked through cover for four.",
        commentaryStatus: "ready",
        createdAt: "2026-12-23T10:00:00.000Z",
      },
      {
        id: "b2",
        matchId: "demo",
        seq: 2,
        inningsNumber: 1,
        overNumber: 1,
        legalBallInOver: 1,
        isLegalDelivery: false,
        batterName: "A. Kapoor",
        bowlerName: "T. Iqbal",
        runsBatter: 0,
        runsExtras: 1,
        totalRuns: 1,
        extraType: "wide",
        isWicket: false,
        wicketType: null,
        dismissedBatter: null,
        commentary: null,
        commentaryStatus: "pending",
        createdAt: "2026-12-23T10:00:03.000Z",
      },
      {
        id: "b3",
        matchId: "demo",
        seq: 3,
        inningsNumber: 1,
        overNumber: 1,
        legalBallInOver: 2,
        isLegalDelivery: true,
        batterName: "A. Kapoor",
        bowlerName: "T. Iqbal",
        runsBatter: 0,
        runsExtras: 0,
        totalRuns: 0,
        extraType: "none",
        isWicket: true,
        wicketType: "bowled",
        dismissedBatter: "A. Kapoor",
        commentary: "Clean bowled!",
        commentaryStatus: "ready",
        createdAt: "2026-12-23T10:00:06.000Z",
      },
    ];

    const detail = buildMatchDetailFromApi(match, balls);
    const inn1 = detail.innings[0]!;
    expect(inn1.runs).toBe(5);
    expect(inn1.wickets).toBe(1);
    expect(inn1.legalBalls).toBe(2);
    expect(inn1.extras.wides).toBe(1);
    expect(inn1.batting[0]?.fours).toBe(1);
    expect(inn1.batting[0]?.isOut).toBe(true);
    expect(inn1.bowling[0]?.wickets).toBe(1);
    expect(inn1.fallOfWickets).toHaveLength(1);
    expect(detail.latestSeq).toBe(3);
    expect(detail.recentBalls[0]?.seq).toBe(3);
  });

  it("isolates active cycle balls so previous cycles never inflate wickets or overs", () => {
    const match: ApiMatchRecord = {
      id: "demo",
      series: "Demo Series",
      venue: "Coastal Stadium",
      format: "T20",
      status: "live",
      teamAName: "Royal Titans",
      teamACode: "RYT",
      teamBName: "Blue Chargers",
      teamBCode: "BLC",
      tossSummary: "BLC chose to bowl",
      currentInnings: 1,
      cycleNumber: 2,
      nextSeq: 3,
      target: null,
      oversPerInnings: 20,
    };

    const makeBall = (seq: number, cycleNumber: number, runsBatter: number, isWicket: boolean): ApiBallRecord => ({
      id: `b${seq}`,
      matchId: "demo",
      seq,
      cycleNumber,
      inningsNumber: 1,
      overNumber: 1,
      legalBallInOver: 1,
      isLegalDelivery: true,
      batterName: "R. Menon",
      bowlerName: "T. Iqbal",
      runsBatter,
      runsExtras: 0,
      totalRuns: runsBatter,
      extraType: "none",
      isWicket,
      wicketType: isWicket ? "caught" : null,
      dismissedBatter: isWicket ? "R. Menon" : null,
      commentary: null,
      commentaryStatus: "pending",
      createdAt: "2026-12-24T10:00:00.000Z",
    });

    // Cycle 1 had 10 wickets (simulated with 10 ball rows); Cycle 2 has only 1 ball (4 runs, 0 wickets).
    const oldCycleBalls = Array.from({ length: 10 }, (_, i) => makeBall(i + 1, 1, 6, true));
    const currentCycleBall = makeBall(11, 2, 4, false);

    const detail = buildMatchDetailFromApi(match, [...oldCycleBalls, currentCycleBall]);
    expect(detail.innings[0]!.runs).toBe(4);
    expect(detail.innings[0]!.wickets).toBe(0);
    expect(detail.innings[0]!.legalBalls).toBe(1);
    expect(detail.latestSeq).toBe(11);
  });

  it("uses cricket overs notation (not decimal) for provider_live matches", () => {
    expect(cricketOversToLegalBalls(11.0)).toBe(66);
    expect(cricketOversToLegalBalls(11.5)).toBe(71);
    expect(cricketOversToLegalBalls(19.5)).toBe(119);
    expect(cricketOversToLegalBalls(20.0)).toBe(120);

    const providerMatch: ApiMatchRecord = {
      id: "cricketdata_test1",
      source: "provider_live",
      series: "Vijay Hazare Trophy",
      venue: "Alur",
      format: "ODI",
      status: "live",
      statusText: "Haryana opt to bowl",
      teamAName: "Services",
      teamACode: "SER",
      teamBName: "Haryana",
      teamBCode: "HAR",
      tossSummary: "Haryana opt to bowl",
      currentInnings: 1,
      nextSeq: 1,
      target: null,
      oversPerInnings: 50,
      scores: [{ inningsLabel: "Services Inning 1", inningsNumber: 1, runs: 66, wickets: 0, overs: 11 }],
    };

    const detail = buildMatchDetailFromApi(providerMatch, []);
    expect(detail.isSampleData).toBe(false);
    expect(detail.format).toBe("ODI");
    expect(detail.innings[0]!.runs).toBe(66);
    expect(detail.innings[0]!.wickets).toBe(0);
    expect(detail.innings[0]!.legalBalls).toBe(66);
  });
});
