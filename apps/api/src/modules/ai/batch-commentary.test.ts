import { describe, expect, it } from "vitest";
import {
  validateBatchCommentaryResponse,
  validatePartialBatchCommentaryResponse,
} from "./provider.js";
import type { PersistedBall } from "../matches/scoring.js";

function makeBall(seq: number): PersistedBall {
  return {
    id: `b-${seq}`,
    matchId: "demo",
    seq,
    cycleNumber: 1,
    inningsNumber: 1,
    overNumber: 1,
    legalBallInOver: ((seq - 1) % 6) + 1,
    isLegalDelivery: true,
    batterName: "R. Menon",
    bowlerName: "T. Iqbal",
    runsBatter: seq % 2 === 0 ? 4 : 1,
    runsExtras: 0,
    totalRuns: seq % 2 === 0 ? 4 : 1,
    extraType: "none",
    isWicket: false,
    wicketType: null,
    dismissedBatter: null,
    commentary: null,
    commentaryStatus: "pending",
    createdAt: new Date(),
  };
}

describe("Phase 8.14 — Batch AI commentary validation", () => {
  const sixBalls = [1, 2, 3, 4, 5, 6].map(makeBall);

  it("reconciles an out-of-order batch of 6 deliveries cleanly by seq", () => {
    const raw = JSON.stringify([
      { seq: 6, commentary: "Six comes off the final ball of the over." },
      { seq: 2, commentary: "Crisp boundary through cover." },
      { seq: 1, commentary: "Pushed into the gap for one." },
      { seq: 4, commentary: "Driven cleanly to the rope." },
      { seq: 3, commentary: "Worked away for a single." },
      { seq: 5, commentary: "Collected for a quick single." },
    ]);
    const validated = validateBatchCommentaryResponse(raw, sixBalls);
    expect(validated).not.toBeNull();
    expect(validated?.size).toBe(6);
    expect(validated?.get(2)).toBe("Crisp boundary through cover.");
    expect(validated?.get(6)).toBe("Six comes off the final ball of the over.");
  });

  it("rejects missing, duplicate, unknown, empty, and malformed responses", () => {
    // Missing seq 6
    expect(
      validateBatchCommentaryResponse(
        JSON.stringify([1, 2, 3, 4, 5].map((s) => ({ seq: s, commentary: "Valid line." }))),
        sixBalls,
      ),
    ).toBeNull();

    // Duplicate seq 1
    expect(
      validateBatchCommentaryResponse(
        JSON.stringify([1, 1, 2, 3, 4, 5].map((s) => ({ seq: s, commentary: "Valid line." }))),
        sixBalls,
      ),
    ).toBeNull();

    // Unknown seq 99
    expect(
      validateBatchCommentaryResponse(
        JSON.stringify([1, 2, 3, 4, 5, 99].map((s) => ({ seq: s, commentary: "Valid line." }))),
        sixBalls,
      ),
    ).toBeNull();

    // Empty commentary string
    expect(
      validateBatchCommentaryResponse(
        JSON.stringify(
          sixBalls.map((b, i) => ({ seq: b.seq, commentary: i === 0 ? "   " : "Valid line." })),
        ),
        sixBalls,
      ),
    ).toBeNull();

    // Malformed JSON
    expect(validateBatchCommentaryResponse("not json at all", sixBalls)).toBeNull();
  });

  it("extracts valid unique subset from partial batch responses without corrupting others", () => {
    const raw = JSON.stringify([
      { seq: 1, commentary: "Worked solidly into leg side for one." },
      { seq: 2, commentary: "   " }, // invalid empty -> skipped
      { seq: 3, commentary: "Duplicate A" },
      { seq: 3, commentary: "Duplicate B" }, // duplicate seq -> both excluded
      { seq: 99, commentary: "Unknown ball" }, // unknown -> skipped
      { seq: 4, commentary: "Driven crisply to the cover boundary." },
    ]);
    const partial = validatePartialBatchCommentaryResponse(raw, sixBalls);
    expect(partial).not.toBeNull();
    expect(partial?.size).toBe(2);
    expect(partial?.get(1)).toBe("Worked solidly into leg side for one.");
    expect(partial?.get(4)).toBe("Driven crisply to the cover boundary.");
    expect(partial?.has(2)).toBe(false);
    expect(partial?.has(3)).toBe(false);
    expect(partial?.has(99)).toBe(false);

    // Completely invalid returns null
    expect(validatePartialBatchCommentaryResponse("not json", sixBalls)).toBeNull();
    expect(validatePartialBatchCommentaryResponse("[]", sixBalls)).toBeNull();
  });
});
