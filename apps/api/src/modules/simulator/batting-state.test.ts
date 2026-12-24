import { describe, expect, it } from "vitest";
import {
  applyDeliveryToBattingState,
  createInitialInningsBattingState,
  DEMO_BATTING_LINEUP,
  DEMO_BOWLERS,
  getActiveBatterIds,
  getNonStrikerId,
  getStrikerId,
  selectNextBowler,
} from "./batting-state.js";

describe("Phase 8.12 — Physical-end batting lineup & strike rotation", () => {
  it("starts with exactly two openers and never introduces #3 without a wicket", () => {
    let state = createInitialInningsBattingState();
    expect(getActiveBatterIds(state)).toEqual(["p-01", "p-02"]);
    expect(getStrikerId(state)).toBe("p-01");
    expect(getNonStrikerId(state)).toBe("p-02");

    // Dot ball
    state = applyDeliveryToBattingState(state, { runsBatter: 0, runsExtras: 0, extraType: "none", isWicket: false }).state;
    expect(getActiveBatterIds(state)).toEqual(["p-01", "p-02"]);
    expect(getStrikerId(state)).toBe("p-01");

    // Boundary 4 — does NOT swap ends
    state = applyDeliveryToBattingState(state, { runsBatter: 4, runsExtras: 0, extraType: "none", isWicket: false }).state;
    expect(getStrikerId(state)).toBe("p-01");
    expect(state.nextBatterIndex).toBe(2);

    // Six — does NOT swap ends
    state = applyDeliveryToBattingState(state, { runsBatter: 6, runsExtras: 0, extraType: "none", isWicket: false }).state;
    expect(getStrikerId(state)).toBe("p-01");
    expect(state.nextBatterIndex).toBe(2);

    // Single — swaps ends WITHOUT introducing a new batter
    state = applyDeliveryToBattingState(state, { runsBatter: 1, runsExtras: 0, extraType: "none", isWicket: false }).state;
    expect(getStrikerId(state)).toBe("p-02");
    expect(getNonStrikerId(state)).toBe("p-01");
    expect(state.nextBatterIndex).toBe(2);
  });

  it("handles end-of-over bowling-end flip accurately without double-swap bugs", () => {
    let state = createInitialInningsBattingState();
    // 5 dot balls
    for (let i = 0; i < 5; i += 1) {
      state = applyDeliveryToBattingState(state, { runsBatter: 0, runsExtras: 0, extraType: "none", isWicket: false }, "bw-01").state;
    }
    // 6th legal ball: wide does NOT complete the over!
    const afterWide = applyDeliveryToBattingState(state, { runsBatter: 0, runsExtras: 1, extraType: "wide", isWicket: false }, "bw-01");
    expect(afterWide.overCompleted).toBe(false);
    expect(afterWide.state.legalBallsInCurrentOver).toBe(5);

    // 6th legal ball: 1 completed run -> batters cross, THEN over flips bowling end => p-01 stays on strike!
    const afterOver = applyDeliveryToBattingState(afterWide.state, { runsBatter: 1, runsExtras: 0, extraType: "none", isWicket: false }, "bw-01");
    expect(afterOver.overCompleted).toBe(true);
    expect(getStrikerId(afterOver.state)).toBe("p-01");
    expect(afterOver.state.lastBowlerId).toBe("bw-01");

    // Next bowler must NOT be bw-01
    expect(selectNextBowler(afterOver.state, DEMO_BOWLERS).id).not.toBe("bw-01");
  });

  it("introduces batter #3 on wicket, supports non-striker run-out, and rejects illegal no-ball dismissals", () => {
    const state = createInitialInningsBattingState();

    // Caught off no-ball is illegal — must NOT dismiss batter
    const illegalNoBall = applyDeliveryToBattingState(state, {
      runsBatter: 0,
      runsExtras: 1,
      extraType: "no_ball",
      isWicket: true,
      dismissalType: "caught",
    });
    expect(illegalNoBall.dismissedBatter).toBeNull();
    expect(getActiveBatterIds(illegalNoBall.state)).toEqual(["p-01", "p-02"]);

    // Valid caught dismissal removes striker p-01 and brings in p-03
    const firstWicket = applyDeliveryToBattingState(illegalNoBall.state, {
      runsBatter: 0,
      runsExtras: 0,
      extraType: "none",
      isWicket: true,
      dismissalType: "caught",
    });
    expect(firstWicket.dismissedBatter?.id).toBe("p-01");
    expect(firstWicket.state.dismissedBatterIds).toEqual(["p-01"]);
    expect(getActiveBatterIds(firstWicket.state)).toContain("p-03");
    expect(getActiveBatterIds(firstWicket.state)).not.toContain("p-01");

    // Valid run-out of non-striker p-02 brings in p-04
    const secondWicket = applyDeliveryToBattingState(firstWicket.state, {
      runsBatter: 0,
      runsExtras: 0,
      extraType: "none",
      isWicket: true,
      dismissalType: "run_out",
      dismissedBatterId: "p-02",
    });
    expect(secondWicket.dismissedBatter?.id).toBe("p-02");
    expect(getActiveBatterIds(secondWicket.state).sort()).toEqual(["p-03", "p-04"]);
  });

  it("maintains cricket invariants across a full 120-delivery T20 sequence", () => {
    let state = createInitialInningsBattingState(DEMO_BATTING_LINEUP);
    let bowler = selectNextBowler(state, DEMO_BOWLERS);
    const outcomes = [0, 1, 2, 4, 6, 1, 0, 0, 3, 1];

    for (let i = 0; i < 120; i += 1) {
      const isWicket = i > 0 && i % 19 === 0 && state.dismissedBatterIds.length < 10;
      const res = applyDeliveryToBattingState(
        state,
        {
          runsBatter: isWicket ? 0 : outcomes[i % outcomes.length]!,
          runsExtras: 0,
          extraType: "none",
          isWicket,
          dismissalType: isWicket ? "bowled" : null,
        },
        bowler.id,
      );
      state = res.state;
      if (res.overCompleted) bowler = selectNextBowler(state, DEMO_BOWLERS);

      const active = getActiveBatterIds(state);
      expect(active.length).toBeLessThanOrEqual(2);
      expect(state.nextBatterIndex).toBeLessThanOrEqual(11);
      for (const id of active) {
        expect(state.dismissedBatterIds).not.toContain(id);
      }
    }
  });
});
