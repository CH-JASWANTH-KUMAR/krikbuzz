import { describe, expect, it } from "vitest";
import { computeMatchup } from "./matchups";
import type { BallRecord } from "@/lib/mocks/types";

function ball(overrides: Partial<BallRecord>): BallRecord {
  return {
    seq: 1,
    innings: 1,
    overLabel: "0.1",
    overNumber: 1,
    runs: 0,
    eventType: "dot",
    label: "·",
    isWicket: false,
    isBoundary: false,
    batter: "R. Menon",
    bowler: "T. Iqbal",
    commentary: "",
    isAiGenerated: false,
    timestamp: "2026-12-26T00:00:00Z",
    ...overrides,
  };
}

describe("computeMatchup", () => {
  it("excludes wides from balls faced and calculates strike rate, dot%, and boundary%", () => {
    const balls: BallRecord[] = [
      ball({ seq: 1, runs: 0, eventType: "dot" }),
      ball({ seq: 2, runs: 4, eventType: "four", isBoundary: true }),
      ball({ seq: 3, runs: 6, eventType: "six", isBoundary: true }),
      ball({ seq: 4, runs: 1, eventType: "wide", label: "WD" }),
      ball({ seq: 5, runs: 0, eventType: "wicket", isWicket: true, commentary: "Caught at mid-off" }),
    ];

    const stats = computeMatchup(balls, "R. Menon", "T. Iqbal");
    expect(stats.ballsFaced).toBe(4);
    expect(stats.runs).toBe(10);
    expect(stats.fours).toBe(1);
    expect(stats.sixes).toBe(1);
    expect(stats.dotBalls).toBe(1);
    expect(stats.dismissals).toBe(1);
    expect(stats.strikeRate).toBe(250);
    expect(stats.dotBallPct).toBe(25);
    expect(stats.boundaryPct).toBe(50);
    expect(stats.insufficientSample).toBe(false);
  });

  it("flags small samples as insufficient", () => {
    const stats = computeMatchup([ball({ seq: 1, runs: 2 })], "R. Menon", "T. Iqbal");
    expect(stats.insufficientSample).toBe(true);
    expect(stats.ballsFaced).toBe(1);
  });
});
