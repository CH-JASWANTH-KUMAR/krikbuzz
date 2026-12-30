import { describe, expect, it, vi } from "vitest";
import { DemoMatchSimulator } from "./engine.js";
import { UnavailableAiProvider } from "../ai/provider.js";
import {
  InMemoryPushSubscriptionStore,
  WicketPushService,
  type PushSender,
} from "../notifications/push-service.js";
import { InMemoryRepository } from "../../repositories/memory.js";
import { createLogger } from "../../utils/logger.js";
import type { MatchWebSocketHub } from "../../websocket/hub.js";

describe("DemoMatchSimulator wicket push integration", () => {
  it("triggers push notifications strictly for wicket deliveries without blocking broadcast", async () => {
    const repo = new InMemoryRepository();
    const broadcastBall = vi.fn();
    const hub = {
      broadcastBall,
      broadcastJson: vi.fn(),
      broadcastChat: vi.fn(),
      getRoomClientCount: () => 1,
    } as unknown as MatchWebSocketHub;

    const send = vi.fn<PushSender["send"]>().mockResolvedValue({ ok: true, statusCode: 201 });
    const logger = createLogger("test");
    const pushService = new WicketPushService(logger, {
      vapidPublicKey: "pub-test",
      store: new InMemoryPushSubscriptionStore(),
      sender: { send },
      retryDelayMs: 0,
    });

    await pushService.subscribe("user-1", {
      matchId: "demo",
      endpoint: "https://push.example.com/demo-fan",
      keys: { p256dh: "p256dh-valid-key-12345", auth: "auth-12345" },
    });
    const notifySpy = vi.spyOn(pushService, "notifyWicket");

    const sim = new DemoMatchSimulator(
      repo,
      hub,
      new UnavailableAiProvider(false),
      logger,
      3000,
      { enableAsyncAi: false, pushService },
    );

    // Emit 9 deliveries (OUTCOMES has exactly 1 wicket at index 8).
    let wickets = 0;
    for (let i = 0; i < 9; i += 1) {
      const ball = await sim.emitSingleDelivery("demo");
      if (ball.isWicket) wickets += 1;
    }

    await new Promise((r) => setTimeout(r, 30));

    expect(broadcastBall).toHaveBeenCalledTimes(9);
    expect(wickets).toBe(1);
    expect(notifySpy).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
