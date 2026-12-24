import { describe, expect, it } from "vitest";
import { AiQuotaManager, parseRetryDelayMs } from "./quota-manager.js";
import { buildDeterministicBallCommentary } from "./provider.js";

describe("Phase 8.10 — AiQuotaManager & circuit breaker", () => {
  it("protects interactive moderation and Ask Match reserve from background commentary", () => {
    const qm = new AiQuotaManager({
      model: "gemini-3.5-flash-lite",
      dailyLimit: 10,
      interactiveReserve: 4,
      commentaryEnabled: true,
    });

    for (let i = 0; i < 6; i += 1) {
      expect(qm.canRequest("commentary").allowed).toBe(true);
      qm.recordAttempt("commentary");
    }

    // Remaining = 4 == reserve => commentary must stop, interactive must stay allowed!
    expect(qm.canRequest("commentary").allowed).toBe(false);
    expect(qm.canRequest("moderation").allowed).toBe(true);
    expect(qm.canRequest("ask_match").allowed).toBe(true);

    const status = qm.getStatus();
    expect(status.budget.usedToday).toBe(6);
    expect(status.budget.remainingToday).toBe(4);
    expect(status.requestsByFeature.commentary).toBe(6);
  });

  it("opens circuit breaker on 429 and recovers after cooldown", () => {
    const qm = new AiQuotaManager({
      model: "gemini-3.5-flash-lite",
      dailyLimit: 500,
      interactiveReserve: 150,
      commentaryEnabled: true,
    });

    const t0 = 1_000_000;
    qm.recordFailure(
      { status: 429, category: "rate_limited", retryable: true, message: "Rate limited" },
      "Please retry in 30s",
      t0,
    );

    expect(qm.canRequest("moderation", t0 + 10_000).allowed).toBe(false);
    expect(qm.getStatus(t0 + 10_000).circuitBreaker.state).toBe("open");

    // Cooldown elapsed => circuit breaker recovers cleanly.
    expect(qm.canRequest("moderation", t0 + 31_000).allowed).toBe(true);
    expect(qm.getStatus(t0 + 31_000).circuitBreaker.state).toBe("closed");
  });

  it("parses retry delays cleanly from Gemini error messages", () => {
    expect(parseRetryDelayMs("Please retry in 42s", 60_000)).toBe(42_000);
    expect(parseRetryDelayMs('retryDelay: "2m"', 60_000)).toBe(120_000);
    expect(parseRetryDelayMs("No delay here", 60_000)).toBe(60_000);
  });

  it("builds accurate deterministic ball commentary without fabricating facts", () => {
    const base = {
      id: "b-1",
      matchId: "demo",
      seq: 1,
      cycleNumber: 1,
      inningsNumber: 1,
      overNumber: 2,
      legalBallInOver: 3,
      isLegalDelivery: true,
      batterName: "R. Menon",
      bowlerName: "T. Iqbal",
      runsBatter: 4,
      runsExtras: 0,
      totalRuns: 4,
      extraType: "none" as const,
      isWicket: false,
      wicketType: null,
      dismissedBatter: null,
      commentary: null,
      commentaryStatus: "pending",
      createdAt: new Date(),
    };
    expect(buildDeterministicBallCommentary(base)).toContain("FOUR! R. Menon");
    expect(
      buildDeterministicBallCommentary({ ...base, runsBatter: 0, totalRuns: 0, isWicket: true, wicketType: "caught" }),
    ).toContain("WICKET! T. Iqbal dismisses R. Menon");
  });
});
