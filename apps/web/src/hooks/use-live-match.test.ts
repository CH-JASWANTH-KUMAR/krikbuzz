import { describe, expect, it } from "vitest";
import { computeReconnectDelayMs, shouldAcceptBallSequence } from "./use-live-match";

describe("useLiveMatch sequence deduplication", () => {
  it("accepts strictly increasing integer sequence numbers only", () => {
    expect(shouldAcceptBallSequence(0, 1)).toBe(true);
    expect(shouldAcceptBallSequence(25, 26)).toBe(true);
    expect(shouldAcceptBallSequence(26, 26)).toBe(false); // duplicate
    expect(shouldAcceptBallSequence(26, 25)).toBe(false); // out-of-order
    expect(shouldAcceptBallSequence(26, 26.5)).toBe(false); // non-integer
  });

  it("applies bounded jittered exponential backoff for reconnects", () => {
    expect(computeReconnectDelayMs(0, () => 0)).toBe(500);
    expect(computeReconnectDelayMs(0, () => 1)).toBe(1000);
    expect(computeReconnectDelayMs(2, () => 0.5)).toBe(3000);
    expect(computeReconnectDelayMs(10, () => 0)).toBe(7500);
    expect(computeReconnectDelayMs(10, () => 1)).toBe(15000);
  });
});
