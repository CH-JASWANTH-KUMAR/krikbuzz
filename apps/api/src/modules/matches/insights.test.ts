import { describe, expect, it } from "vitest";
import { buildAskEvidence, buildCatchUpSummary } from "./insights.js";
import type { PersistedBall } from "./scoring.js";

function makeBall(overrides: Partial<PersistedBall> & { seq: number }): PersistedBall {
  return {
    id: `b-${overrides.seq}`,
    matchId: "demo",
    cycleNumber: 1,
    inningsNumber: 1,
    overNumber: 1,
    legalBallInOver: 1,
    isLegalDelivery: true,
    batterName: "R. Menon",
    bowlerName: "T. Iqbal",
    runsBatter: 1,
    runsExtras: 0,
    totalRuns: 1,
    extraType: "none",
    isWicket: false,
    wicketType: null,
    dismissedBatter: null,
    commentary: null,
    commentaryStatus: "ready",
    createdAt: new Date("2026-12-26T00:00:00Z"),
    ...overrides,
  };
}

describe("Match insights (Smart Catch-up & Ask evidence)", () => {
  const sampleBalls: PersistedBall[] = [
    makeBall({ seq: 1, overNumber: 1, legalBallInOver: 1, runsBatter: 0, totalRuns: 0 }),
    makeBall({ seq: 2, overNumber: 1, legalBallInOver: 2, runsBatter: 4, totalRuns: 4 }),
    makeBall({ seq: 3, overNumber: 1, legalBallInOver: 3, runsBatter: 6, totalRuns: 6 }),
    makeBall({ seq: 4, overNumber: 1, legalBallInOver: 4, runsBatter: 0, totalRuns: 0, isWicket: true }),
    makeBall({ seq: 5, overNumber: 1, legalBallInOver: 5, runsBatter: 0, runsExtras: 1, totalRuns: 1, isLegalDelivery: false, extraType: "wide" }),
    makeBall({ seq: 6, cycleNumber: 2, overNumber: 1, legalBallInOver: 1, runsBatter: 2, totalRuns: 2 }),
  ];

  it("summarizes missed deliveries strictly within the active cycle", () => {
    const summary = buildCatchUpSummary("demo", sampleBalls, 1, 1);
    expect(summary.missedBalls).toBe(4);
    expect(summary.runs).toBe(11);
    expect(summary.fours).toBe(1);
    expect(summary.sixes).toBe(1);
    expect(summary.wickets).toBe(1);
    expect(summary.keyMoments.map((m) => m.type)).toEqual(["four", "six", "wicket"]);
    expect(summary.overSummaries[0]).toMatchObject({ runs: 11, wickets: 1, legalBalls: 3 });
  });

  it("returns dataAvailable=false when no persisted balls exist", () => {
    const empty = buildCatchUpSummary("provider-1", [], 0, 1);
    expect(empty.dataAvailable).toBe(false);
    expect(empty.missedBalls).toBe(0);
  });

  it("builds verified Ask Match evidence tied to persisted balls", () => {
    const evidence = buildAskEvidence("Why is there pressure with wickets and run rate?", sampleBalls, {
      id: "demo",
      source: "simulated",
      currentInnings: 1,
      cycleNumber: 1,
      target: null,
      tossSummary: "Blue Chargers opt to bowl",
      venue: "Coastal Stadium",
      scores: [],
    });
    expect(evidence.some((e) => e.type === "score")).toBe(true);
    expect(evidence.some((e) => e.type === "run_rate")).toBe(true);
    expect(evidence.some((e) => e.type === "wicket" && e.seq === 4)).toBe(true);
  });
});
