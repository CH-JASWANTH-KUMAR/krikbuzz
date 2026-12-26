import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../../utils/logger.js";
import { WicketPushService, type PushSender } from "./push-service.js";

describe("WicketPushService", () => {
  it("subscribes, deduplicates wickets per (matchId, seq), and prunes 410 expired subscriptions", async () => {
    const send = vi.fn<PushSender["send"]>().mockImplementation((sub) => {
      if (sub.endpoint.includes("expired")) {
        return Promise.resolve({ ok: false, statusCode: 410 });
      }
      return Promise.resolve({ ok: true, statusCode: 201 });
    });

    const svc = new WicketPushService(createLogger("test"), {
      vapidPublicKey: "pub-key-test",
      sender: { send },
    });

    svc.subscribe("user-1", {
      matchId: "demo",
      endpoint: "https://push.example.com/active",
      keys: { p256dh: "p256dh-valid-key-12345", auth: "auth-12345" },
    });
    svc.subscribe("user-2", {
      matchId: "demo",
      endpoint: "https://push.example.com/expired",
      keys: { p256dh: "p256dh-expired-key-123", auth: "auth-expired" },
    });

    const first = await svc.notifyWicket({
      matchId: "demo",
      seq: 12,
      batterName: "R. Menon",
      bowlerName: "T. Iqbal",
      inningsNumber: 1,
      overNumber: 2,
      legalBallInOver: 4,
    });
    expect(first).toEqual({ sent: 1, pruned: 1, skippedDuplicate: false });
    expect(send).toHaveBeenCalledTimes(2);
    expect(svc.getPublicStatus("user-2", "demo").subscribed).toBe(false);
    expect(svc.getPublicStatus("user-1", "demo").subscribed).toBe(true);

    // Duplicate replay of same (matchId, seq) must not send again.
    const dup = await svc.notifyWicket({
      matchId: "demo",
      seq: 12,
      batterName: "R. Menon",
      bowlerName: "T. Iqbal",
      inningsNumber: 1,
      overNumber: 2,
      legalBallInOver: 4,
    });
    expect(dup).toEqual({ sent: 0, pruned: 0, skippedDuplicate: true });
    expect(send).toHaveBeenCalledTimes(2);

    // Unsubscribe cleans up cleanly.
    expect(svc.unsubscribe("user-1")).toBe(1);
    expect(svc.getPublicStatus("user-1", "demo").subscribed).toBe(false);
  });
});
