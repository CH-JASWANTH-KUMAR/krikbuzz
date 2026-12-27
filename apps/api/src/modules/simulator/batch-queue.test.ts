import { describe, expect, it, vi } from "vitest";
import { DemoMatchSimulator } from "./engine.js";
import { AiQuotaManager } from "../ai/quota-manager.js";
import type { AiProvider } from "../ai/provider.js";
import { InMemoryRepository } from "../../repositories/memory.js";
import { createLogger } from "../../utils/logger.js";
import type { MatchWebSocketHub } from "../../websocket/hub.js";

function makeMockHub() {
  const broadcastBall = vi.fn();
  const broadcastJson = vi.fn();
  return {
    hub: {
      broadcastBall,
      broadcastJson,
      broadcastChat: vi.fn(),
      getRoomClientCount: () => 2,
    } as unknown as MatchWebSocketHub,
    broadcastBall,
    broadcastJson,
  };
}

describe("Phase 8.14.1 & Real-Time Commentary — Simulator batch commentary queue", () => {
  it("emits immediate deterministic commentary then enriches in place with 1 Gemini batch of 6", async () => {
    const repo = new InMemoryRepository();
    const { hub, broadcastBall, broadcastJson } = makeMockHub();
    const logger = createLogger("test");
    const quota = new AiQuotaManager({
      model: "gemini-3.5-flash-lite",
      dailyLimit: 500,
      interactiveReserve: 150,
      commentaryEnabled: true,
    });

    const generateBallCommentaryBatch = vi
      .fn()
      .mockImplementation(async (balls: Array<{ seq: number }>) => {
        await new Promise((r) => setTimeout(r, 20));
        const lines = new Map<number, string>();
        for (const b of balls) lines.set(b.seq, `AI commentary for ball #${b.seq}`);
        return { lines, source: "gemini" as const };
      });

    const ai: AiProvider = {
      isConfigured: () => true,
      getModel: () => "gemini-3.5-flash-lite",
      moderateMessage: vi.fn(),
      generateBallCommentary: vi.fn(),
      generateBallCommentaryBatch,
      answerMatchQuestion: vi.fn(),
    };

    const sim = new DemoMatchSimulator(repo, hub, ai, logger, 3000, {
      enableAsyncAi: true,
      quotaManager: quota,
      commentaryBatchSize: 6,
    });

    for (let i = 0; i < 6; i += 1) {
      await sim.emitSingleDelivery("demo");
    }

    // All 6 balls broadcast immediately with provisional deterministic commentary before Gemini returns.
    expect(broadcastBall).toHaveBeenCalledTimes(6);
    const beforeAi = await repo.getBallsSince("demo", 0);
    expect(beforeAi).toHaveLength(6);
    expect(beforeAi.every((b) => Boolean(b.commentary))).toBe(true);
    expect(beforeAi.every((b) => b.commentaryStatus === "fallback")).toBe(true);

    // Wait for async batch flush triggered at ball #6.
    await new Promise((r) => setTimeout(r, 60));

    expect(generateBallCommentaryBatch).toHaveBeenCalledTimes(1);
    const stats = sim.getCommentaryStats();
    expect(stats.geminiCount).toBe(6);
    expect(stats.fallbackCount).toBe(0);
    expect(quota.getStatus().requestsByFeature.commentary).toBe(1);

    // Persisted entries are enriched in place — strictly 6 unique balls in exact seq order.
    const afterAi = await repo.getBallsSince("demo", 0);
    expect(afterAi).toHaveLength(6);
    expect(afterAi.map((b) => b.seq)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(afterAi.every((b) => b.commentaryStatus === "ready")).toBe(true);
    expect(afterAi[0]?.commentary).toBe("AI commentary for ball #1");
    expect(afterAi[5]?.commentary).toBe("AI commentary for ball #6");

    // Late fallback write MUST NOT overwrite Gemini-enriched commentary.
    await repo.updateBallCommentary("demo", 1, "Late fallback line", "fallback");
    const afterLateFallback = await repo.getBallsSince("demo", 0);
    expect(afterLateFallback[0]?.commentary).toBe("AI commentary for ball #1");
    expect(afterLateFallback[0]?.commentaryStatus).toBe("ready");

    const commentaryEvents = broadcastJson.mock.calls.filter(
      (call) => (call[1] as { type?: string }).type === "commentary",
    );
    const provisionalEvents = commentaryEvents.filter(
      (call) => (call[1] as { source?: string }).source === "deterministic_fallback",
    );
    const geminiEvents = commentaryEvents.filter(
      (call) => (call[1] as { source?: string }).source === "gemini",
    );
    expect(provisionalEvents).toHaveLength(6);
    expect(geminiEvents).toHaveLength(6);
  });

  it("opens circuit breaker on 429 and preserves immediate deterministic fallback", async () => {
    const repo = new InMemoryRepository();
    const { hub, broadcastJson } = makeMockHub();
    const logger = createLogger("test");
    const quota = new AiQuotaManager({
      model: "gemini-3.5-flash-lite",
      dailyLimit: 500,
      interactiveReserve: 150,
      commentaryEnabled: true,
    });

    const generateBallCommentaryBatch = vi.fn().mockRejectedValue({
      status: 429,
      message: "Quota exceeded. Please retry in 60s",
    });

    const ai: AiProvider = {
      isConfigured: () => true,
      getModel: () => "gemini-3.5-flash-lite",
      moderateMessage: vi.fn(),
      generateBallCommentary: vi.fn(),
      generateBallCommentaryBatch,
      answerMatchQuestion: vi.fn(),
    };

    const sim = new DemoMatchSimulator(repo, hub, ai, logger, 3000, {
      enableAsyncAi: true,
      quotaManager: quota,
      commentaryBatchSize: 2,
    });

    await sim.emitSingleDelivery("demo");
    await sim.emitSingleDelivery("demo");
    await new Promise((r) => setTimeout(r, 40));

    // Only 1 Gemini attempt — NO retry storm on 429!
    expect(generateBallCommentaryBatch).toHaveBeenCalledTimes(1);
    expect(quota.getStatus().circuitBreaker.state).toBe("open");
    expect(sim.getCommentaryStats().geminiCount).toBe(0);
    expect(sim.getCommentaryStats().fallbackCount).toBe(2);

    const balls = await repo.getBallsSince("demo", 0);
    expect(balls).toHaveLength(2);
    expect(balls.every((b) => Boolean(b.commentary) && b.commentaryStatus === "fallback")).toBe(true);

    const commentaryEvents = broadcastJson.mock.calls.filter(
      (call) => (call[1] as { type?: string }).type === "commentary",
    );
    expect(commentaryEvents).toHaveLength(2);
    expect((commentaryEvents[0]![1] as { source?: string }).source).toBe("deterministic_fallback");
  });

  it("keeps deterministic commentary intact on timeout and malformed responses", async () => {
    const repo = new InMemoryRepository();
    const { hub } = makeMockHub();
    const logger = createLogger("test");
    const quota = new AiQuotaManager({
      model: "gemini-3.5-flash-lite",
      dailyLimit: 500,
      interactiveReserve: 150,
      commentaryEnabled: true,
    });

    const generateBallCommentaryBatch = vi
      .fn()
      .mockRejectedValue(new Error("Malformed batch commentary response from Gemini."));

    const ai: AiProvider = {
      isConfigured: () => true,
      getModel: () => "gemini-3.5-flash-lite",
      moderateMessage: vi.fn(),
      generateBallCommentary: vi.fn(),
      generateBallCommentaryBatch,
      answerMatchQuestion: vi.fn(),
    };

    const sim = new DemoMatchSimulator(repo, hub, ai, logger, 3000, {
      enableAsyncAi: true,
      quotaManager: quota,
      commentaryBatchSize: 2,
    });

    await sim.emitSingleDelivery("demo");
    await sim.emitSingleDelivery("demo");
    await new Promise((r) => setTimeout(r, 40));

    const balls = await repo.getBallsSince("demo", 0);
    expect(balls).toHaveLength(2);
    expect(balls.every((b) => Boolean(b.commentary) && b.commentaryStatus === "fallback")).toBe(true);
    expect(sim.getCommentaryStats().geminiCount).toBe(0);
    expect(sim.getCommentaryStats().fallbackCount).toBe(2);
  });

  it("flushes incomplete batches cleanly via flushCommentaryQueue()", async () => {
    const repo = new InMemoryRepository();
    const { hub } = makeMockHub();
    const logger = createLogger("test");
    const quota = new AiQuotaManager({
      model: "gemini-3.5-flash-lite",
      dailyLimit: 500,
      interactiveReserve: 150,
      commentaryEnabled: true,
    });

    const generateBallCommentaryBatch = vi
      .fn()
      .mockImplementation((balls: Array<{ seq: number }>) => {
        const lines = new Map<number, string>();
        for (const b of balls) lines.set(b.seq, `Tail AI #${b.seq}`);
        return Promise.resolve({ lines, source: "gemini" as const });
      });

    const ai: AiProvider = {
      isConfigured: () => true,
      getModel: () => "gemini-3.5-flash-lite",
      moderateMessage: vi.fn(),
      generateBallCommentary: vi.fn(),
      generateBallCommentaryBatch,
      answerMatchQuestion: vi.fn(),
    };

    const sim = new DemoMatchSimulator(repo, hub, ai, logger, 3000, {
      enableAsyncAi: true,
      quotaManager: quota,
      commentaryBatchSize: 6,
    });

    // Only 3 balls delivered (< batch size 6).
    for (let i = 0; i < 3; i += 1) {
      await sim.emitSingleDelivery("demo");
    }
    expect(generateBallCommentaryBatch).toHaveBeenCalledTimes(0);

    await sim.flushCommentaryQueue();
    expect(generateBallCommentaryBatch).toHaveBeenCalledTimes(1);

    const balls = await repo.getBallsSince("demo", 0);
    expect(balls).toHaveLength(3);
    expect(balls.every((b) => b.commentaryStatus === "ready")).toBe(true);
    expect(balls[2]?.commentary).toBe("Tail AI #3");
  });

  it("produces immediate commentary for every delivery even when Gemini is disabled", async () => {
    const repo = new InMemoryRepository();
    const { hub } = makeMockHub();
    const logger = createLogger("test");
    const quota = new AiQuotaManager({
      model: "gemini-3.5-flash-lite",
      dailyLimit: 500,
      interactiveReserve: 150,
      commentaryEnabled: false,
    });

    const generateBallCommentaryBatch = vi.fn();
    const ai: AiProvider = {
      isConfigured: () => false,
      moderateMessage: vi.fn(),
      generateBallCommentary: vi.fn(),
      generateBallCommentaryBatch,
      answerMatchQuestion: vi.fn(),
    };

    const sim = new DemoMatchSimulator(repo, hub, ai, logger, 3000, {
      enableAsyncAi: true,
      quotaManager: quota,
      commentaryBatchSize: 6,
    });

    for (let i = 0; i < 3; i += 1) {
      await sim.emitSingleDelivery("demo");
    }
    await sim.flushCommentaryQueue();

    expect(generateBallCommentaryBatch).not.toHaveBeenCalled();
    const balls = await repo.getBallsSince("demo", 0);
    expect(balls).toHaveLength(3);
    expect(balls.every((b) => Boolean(b.commentary) && b.commentaryStatus === "fallback")).toBe(true);
  });
});
