import { describe, expect, it } from "vitest";
import { buildMatchDetailFromApi } from "@/lib/api/mappers";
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
});
