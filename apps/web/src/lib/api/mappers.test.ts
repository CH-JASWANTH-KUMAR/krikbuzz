import { describe, expect, it } from "vitest";
import { buildMatchDetailFromApi, cricketOversToLegalBalls } from "@/lib/api/mappers";
import type { ApiBallRecord, ApiMatchRecord } from "@/lib/api/types";

describe("Phase 8.13 — Batting order integrity & score reconciliation", () => {
  it("preserves original batting entry order even after openers are dismissed", () => {
    const match: ApiMatchRecord = {
      id: "demo",
      series: "Demo Series",
      venue: "Coastal Stadium",
      format: "T20",
      status: "live",
      source: "simulated",
      teamAName: "Royal Titans",
      teamACode: "RYT",
      teamBName: "Blue Chargers",
      teamBCode: "BLC",
      tossSummary: "Blue Chargers opted to bowl",
      currentInnings: 1,
      cycleNumber: 1,
      nextSeq: 7,
      target: null,
      oversPerInnings: 20,
      scores: [],
    };
    const ts = new Date().toISOString();
    const balls: ApiBallRecord[] = [
      { id: "b1", matchId: "demo", seq: 1, cycleNumber: 1, inningsNumber: 1, overNumber: 1, legalBallInOver: 1, isLegalDelivery: true, batterName: "R. Menon", bowlerName: "T. Iqbal", runsBatter: 4, runsExtras: 0, totalRuns: 4, extraType: "none", isWicket: false, wicketType: null, dismissedBatter: null, commentary: null, commentaryStatus: "ready", createdAt: ts },
      { id: "b2", matchId: "demo", seq: 2, cycleNumber: 1, inningsNumber: 1, overNumber: 1, legalBallInOver: 2, isLegalDelivery: true, batterName: "S. Verma", bowlerName: "T. Iqbal", runsBatter: 6, runsExtras: 0, totalRuns: 6, extraType: "none", isWicket: false, wicketType: null, dismissedBatter: null, commentary: null, commentaryStatus: "ready", createdAt: ts },
      { id: "b3", matchId: "demo", seq: 3, cycleNumber: 1, inningsNumber: 1, overNumber: 1, legalBallInOver: 3, isLegalDelivery: true, batterName: "S. Verma", bowlerName: "T. Iqbal", runsBatter: 0, runsExtras: 0, totalRuns: 0, extraType: "none", isWicket: true, wicketType: "caught", dismissedBatter: "S. Verma", commentary: null, commentaryStatus: "ready", createdAt: ts },
      { id: "b4", matchId: "demo", seq: 4, cycleNumber: 1, inningsNumber: 1, overNumber: 1, legalBallInOver: 4, isLegalDelivery: true, batterName: "H. Gill", bowlerName: "T. Iqbal", runsBatter: 2, runsExtras: 0, totalRuns: 2, extraType: "none", isWicket: false, wicketType: null, dismissedBatter: null, commentary: null, commentaryStatus: "ready", createdAt: ts },
      { id: "b5", matchId: "demo", seq: 5, cycleNumber: 1, inningsNumber: 1, overNumber: 1, legalBallInOver: 5, isLegalDelivery: true, batterName: "R. Menon", bowlerName: "T. Iqbal", runsBatter: 0, runsExtras: 0, totalRuns: 0, extraType: "none", isWicket: true, wicketType: "bowled", dismissedBatter: "R. Menon", commentary: null, commentaryStatus: "ready", createdAt: ts },
      { id: "b6", matchId: "demo", seq: 6, cycleNumber: 1, inningsNumber: 1, overNumber: 1, legalBallInOver: 6, isLegalDelivery: true, batterName: "A. Kapoor", bowlerName: "T. Iqbal", runsBatter: 1, runsExtras: 0, totalRuns: 1, extraType: "none", isWicket: false, wicketType: null, dismissedBatter: null, commentary: null, commentaryStatus: "ready", createdAt: ts },
    ];

    const detail = buildMatchDetailFromApi(match, balls);
    const inn1 = detail.innings[0]!;
    expect(inn1.batting.map((b) => b.name)).toEqual(["R. Menon", "S. Verma", "H. Gill", "A. Kapoor"]);
    expect(inn1.batting[0]?.isOut).toBe(true);
    expect(inn1.batting[1]?.isOut).toBe(true);
    expect(inn1.batting[2]?.isOut).toBe(false);
    expect(inn1.batting[3]?.isOut).toBe(false);
    const sumBatter = inn1.batting.reduce((s, b) => s + b.runs, 0);
    const totalExtras = inn1.extras.wides + inn1.extras.noBalls + inn1.extras.byes + inn1.extras.legByes;
    expect(sumBatter + totalExtras).toBe(inn1.runs);
    expect(detail.partnership).toEqual({ runs: 1, balls: 1 });
  });
});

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
