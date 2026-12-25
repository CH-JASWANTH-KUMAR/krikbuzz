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

describe("Phase 8.14.1 — Simulator batch commentary queue", () => {
  it("flushes 6 balls in a single Gemini batch call without blocking ball broadcast", async () => {
    const repo = new InMemoryRepository();
    const { hub, broadcastBall, broadcastJson } = makeMockHub();
    const logger = createLogger("test");
    const quota = new AiQuotaManager({
      model: "gemini-3.5-flash-lite",
      dailyLimit: 500,
      interactiveReserve: 150,
      commentaryEnabled: true,
    });

    const generateBallCommentaryBatch = vi.fn().mockImplementation(async (balls: Array<{ seq: number }>) => {
      await new Promise((r) => setTimeout(r, 10));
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

    // All 6 balls broadcast immediately before waiting for commentary.
    expect(broadcastBall).toHaveBeenCalledTimes(6);

    // Wait briefly for the async batch flush triggered at ball #6.
    await new Promise((r) => setTimeout(r, 50));

    expect(generateBallCommentaryBatch).toHaveBeenCalledTimes(1);
    const stats = sim.getCommentaryStats();
    expect(stats.geminiCount).toBe(6);
    expect(stats.fallbackCount).toBe(0);
    expect(quota.getStatus().requestsByFeature.commentary).toBe(1);

    const commentaryEvents = broadcastJson.mock.calls.filter(
      (call) => (call[1] as { type?: string }).type === "commentary",
    );
    expect(commentaryEvents).toHaveLength(6);
  });

  it("opens circuit breaker on 429 and falls back honestly to deterministic_fallback", async () => {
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

    const commentaryEvents = broadcastJson.mock.calls.filter(
      (call) => (call[1] as { type?: string }).type === "commentary",
    );
    expect(commentaryEvents).toHaveLength(2);
    expect((commentaryEvents[0]![1] as { source?: string }).source).toBe("deterministic_fallback");
  });
});
