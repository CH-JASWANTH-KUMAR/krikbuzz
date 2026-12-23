import { describe, expect, it } from "vitest";
import {
  calculateRunRate,
  classifyRunBucket,
  computeNextBallCoordinates,
  deriveInningsScore,
  deriveTopScorer,
  formatOversFromLegalBalls,
  isInningsComplete,
  isLegalDelivery,
  scorePredictionBucket,
  type PersistedBall,
} from "./scoring.js";

function makeBall(overrides: Partial<PersistedBall> & { seq: number }): PersistedBall {
  return {
    id: `ball-${overrides.seq}`,
    matchId: "demo",
    inningsNumber: 1,
    overNumber: 1,
    legalBallInOver: 1,
    isLegalDelivery: true,
    batterName: "R. Menon",
    bowlerName: "T. Iqbal",
    runsBatter: 0,
    runsExtras: 0,
    totalRuns: 0,
    extraType: "none",
    isWicket: false,
    wicketType: null,
    dismissedBatter: null,
    commentary: null,
    commentaryStatus: "pending",
    createdAt: new Date(),
    ...overrides,
  };
}

describe("cricket scoring engine", () => {
  it("distinguishes legal deliveries from wides and no-balls", () => {
    expect(isLegalDelivery("none")).toBe(true);
    expect(isLegalDelivery("bye")).toBe(true);
    expect(isLegalDelivery("leg_bye")).toBe(true);
    expect(isLegalDelivery("wide")).toBe(false);
    expect(isLegalDelivery("no_ball")).toBe(false);
  });

  it("formats overs and run rate accurately", () => {
    expect(formatOversFromLegalBalls(0)).toBe("0.0");
    expect(formatOversFromLegalBalls(5)).toBe("0.5");
    expect(formatOversFromLegalBalls(6)).toBe("1.0");
    expect(formatOversFromLegalBalls(100)).toBe("16.4");
    expect(calculateRunRate(142, 100)).toBe(8.52);
    expect(calculateRunRate(0, 0)).toBe(0);
  });

  it("does not advance legal ball count on wide deliveries", () => {
    const first = computeNextBallCoordinates(0, "none");
    expect(first).toEqual({ overNumber: 1, legalBallInOver: 1, isLegalDelivery: true });
    const wide = computeNextBallCoordinates(1, "wide");
    expect(wide).toEqual({ overNumber: 1, legalBallInOver: 1, isLegalDelivery: false });
    const nextLegal = computeNextBallCoordinates(1, "none");
    expect(nextLegal).toEqual({ overNumber: 1, legalBallInOver: 2, isLegalDelivery: true });
  });

  it("derives innings totals, extras, wickets, and top scorer from persisted balls", () => {
    const balls: PersistedBall[] = [
      makeBall({ seq: 1, runsBatter: 4, totalRuns: 4, batterName: "A. Kapoor" }),
      makeBall({
        seq: 2,
        isLegalDelivery: false,
        extraType: "wide",
        runsExtras: 1,
        totalRuns: 1,
        batterName: "A. Kapoor",
      }),
      makeBall({
        seq: 3,
        runsBatter: 6,
        totalRuns: 6,
        batterName: "R. Menon",
        legalBallInOver: 2,
      }),
      makeBall({
        seq: 4,
        isWicket: true,
        wicketType: "bowled",
        dismissedBatter: "R. Menon",
        legalBallInOver: 3,
      }),
    ];

    const score = deriveInningsScore(balls, 1);
    expect(score.runs).toBe(11);
    expect(score.wickets).toBe(1);
    expect(score.legalBalls).toBe(3);
    expect(score.overs).toBe("0.3");
    expect(score.extras.wides).toBe(1);
    expect(deriveTopScorer(balls)).toEqual({ name: "R. Menon", runs: 6, balls: 2 });
  });

  it("classifies prediction buckets and scores exact / adjacent / miss correctly", () => {
    expect(classifyRunBucket(0)).toBe("0-5");
    expect(classifyRunBucket(5)).toBe("0-5");
    expect(classifyRunBucket(6)).toBe("6-10");
    expect(classifyRunBucket(10)).toBe("6-10");
    expect(classifyRunBucket(11)).toBe("11+");

    expect(scorePredictionBucket("6-10", "6-10")).toBe(10);
    expect(scorePredictionBucket("0-5", "6-10")).toBe(3);
    expect(scorePredictionBucket("6-10", "11+")).toBe(3);
    expect(scorePredictionBucket("0-5", "11+")).toBe(0);
    expect(scorePredictionBucket("11+", "0-5")).toBe(0);
  });

  it("completes innings accurately on 10 wickets, 20 overs, or target reached", () => {
    expect(
      isInningsComplete({
        inningsNumber: 1,
        runs: 142,
        wickets: 9,
        legalBalls: 119,
        oversPerInnings: 20,
        target: null,
      }),
    ).toEqual({ complete: false, reason: null });

    expect(
      isInningsComplete({
        inningsNumber: 1,
        runs: 150,
        wickets: 10,
        legalBalls: 88,
        oversPerInnings: 20,
        target: null,
      }),
    ).toEqual({ complete: true, reason: "all_out" });

    expect(
      isInningsComplete({
        inningsNumber: 1,
        runs: 185,
        wickets: 4,
        legalBalls: 120,
        oversPerInnings: 20,
        target: null,
      }),
    ).toEqual({ complete: true, reason: "overs_complete" });

    expect(
      isInningsComplete({
        inningsNumber: 2,
        runs: 186,
        wickets: 3,
        legalBalls: 102,
        oversPerInnings: 20,
        target: 186,
      }),
    ).toEqual({ complete: true, reason: "target_reached" });
  });
});
