import { describe, expect, it } from "vitest";
import { shouldAcceptBallSequence } from "./use-live-match";

describe("useLiveMatch sequence deduplication", () => {
  it("accepts strictly increasing integer sequence numbers only", () => {
    expect(shouldAcceptBallSequence(0, 1)).toBe(true);
    expect(shouldAcceptBallSequence(25, 26)).toBe(true);
    expect(shouldAcceptBallSequence(26, 26)).toBe(false); // duplicate
    expect(shouldAcceptBallSequence(26, 25)).toBe(false); // out-of-order
    expect(shouldAcceptBallSequence(26, 26.5)).toBe(false); // non-integer
  });
});
