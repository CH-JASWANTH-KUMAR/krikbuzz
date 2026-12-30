import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../../utils/logger.js";
import {
  InMemoryPushSubscriptionStore,
  WicketPushService,
  type PushSender,
} from "./push-service.js";

describe("WicketPushService", () => {
  it("subscribes across matches, scopes by match, deduplicates wickets, and prunes 410 expired endpoints", async () => {
    const send = vi.fn<PushSender["send"]>().mockImplementation((sub) => {
      if (sub.endpoint.includes("expired")) {
        return Promise.resolve({ ok: false, statusCode: 410 });
      }
      return Promise.resolve({ ok: true, statusCode: 201 });
    });

    const store = new InMemoryPushSubscriptionStore();
    const svc = new WicketPushService(createLogger("test"), {
      vapidPublicKey: "pub-key-test",
      store,
      sender: { send },
      retryDelayMs: 0,
    });

    await svc.subscribe("user-1", {
      matchId: "demo",
      endpoint: "https://push.example.com/active",
      keys: { p256dh: "p256dh-valid-key-12345", auth: "auth-12345" },
    });
    // Same user subscribed to a second match must NOT be notified for demo wickets.
    await svc.subscribe("user-1", {
      matchId: "other-match",
      endpoint: "https://push.example.com/active",
      keys: { p256dh: "p256dh-valid-key-12345", auth: "auth-12345" },
    });
    await svc.subscribe("user-2", {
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
    expect(first).toEqual({ sent: 1, pruned: 1, failed: 0, skippedDuplicate: 0 });
    expect(send).toHaveBeenCalledTimes(2);
    expect((await svc.getPublicStatus("user-2", "demo")).subscribed).toBe(false);
    expect((await svc.getPublicStatus("user-1", "demo")).subscribed).toBe(true);
    expect((await svc.getPublicStatus("user-1", "other-match")).subscribed).toBe(true);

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
    expect(dup).toEqual({ sent: 0, pruned: 0, failed: 0, skippedDuplicate: 1 });
    expect(send).toHaveBeenCalledTimes(2);

    // Cross-user unsubscribe MUST fail (return 0 removed).
    expect(await svc.unsubscribe("user-2", "https://push.example.com/active", "demo")).toBe(0);
    expect((await svc.getPublicStatus("user-1", "demo")).subscribed).toBe(true);

    // User-scoped unsubscribe removes only the targeted match.
    expect(await svc.unsubscribe("user-1", "https://push.example.com/active", "demo")).toBe(1);
    expect((await svc.getPublicStatus("user-1", "demo")).subscribed).toBe(false);
    expect((await svc.getPublicStatus("user-1", "other-match")).subscribed).toBe(true);
  });

  it("prevents duplicate deliveries across two independent instances sharing a store", async () => {
    const send = vi.fn<PushSender["send"]>().mockResolvedValue({ ok: true, statusCode: 201 });
    const sharedStore = new InMemoryPushSubscriptionStore();
    const logger = createLogger("test");

    const instanceA = new WicketPushService(logger, {
      vapidPublicKey: "pub-key-test",
      store: sharedStore,
      sender: { send },
      retryDelayMs: 0,
    });
    const instanceB = new WicketPushService(logger, {
      vapidPublicKey: "pub-key-test",
      store: sharedStore,
      sender: { send },
      retryDelayMs: 0,
    });

    await instanceA.subscribe("user-1", {
      matchId: "demo",
      endpoint: "https://push.example.com/shared",
      keys: { p256dh: "p256dh-valid-key-12345", auth: "auth-12345" },
    });

    const [resA, resB] = await Promise.all([
      instanceA.notifyWicket({
        matchId: "demo",
        seq: 42,
        batterName: "H. Gill",
        bowlerName: "V. Das",
        inningsNumber: 1,
        overNumber: 4,
        legalBallInOver: 2,
      }),
      instanceB.notifyWicket({
        matchId: "demo",
        seq: 42,
        batterName: "H. Gill",
        bowlerName: "V. Das",
        inningsNumber: 1,
        overNumber: 4,
        legalBallInOver: 2,
      }),
    ]);

    expect(send).toHaveBeenCalledTimes(1);
    expect(resA.sent + resB.sent).toBe(1);
    expect(resA.skippedDuplicate + resB.skippedDuplicate).toBe(1);
  });

  it("retries transient push failures with bounded backoff and skips unconfigured senders", async () => {
    let callCount = 0;
    const send = vi.fn<PushSender["send"]>().mockImplementation(() => {
      callCount += 1;
      if (callCount < 2) {
        return Promise.resolve({ ok: false, statusCode: 503, transient: true });
      }
      return Promise.resolve({ ok: true, statusCode: 201 });
    });

    const store = new InMemoryPushSubscriptionStore();
    const svc = new WicketPushService(createLogger("test"), {
      vapidPublicKey: "pub-key-test",
      store,
      sender: { send },
      retryDelayMs: 0,
    });

    await svc.subscribe("user-1", {
      matchId: "demo",
      endpoint: "https://push.example.com/flaky",
      keys: { p256dh: "p256dh-valid-key-12345", auth: "auth-12345" },
    });

    const res = await svc.notifyWicket({
      matchId: "demo",
      seq: 99,
      batterName: "A. Kapoor",
      bowlerName: "V. Das",
      inningsNumber: 1,
      overNumber: 6,
      legalBallInOver: 1,
    });
    expect(res).toEqual({ sent: 1, pruned: 0, failed: 0, skippedDuplicate: 0 });
    expect(send).toHaveBeenCalledTimes(2);

    // Unconfigured service reports false and sends zero notifications.
    const unconfigured = new WicketPushService(createLogger("test"));
    expect(unconfigured.isConfigured()).toBe(false);
    const noop = await unconfigured.notifyWicket({
      matchId: "demo",
      seq: 100,
      batterName: "A. Kapoor",
      bowlerName: "V. Das",
      inningsNumber: 1,
      overNumber: 6,
      legalBallInOver: 2,
    });
    expect(noop).toEqual({ sent: 0, pruned: 0, failed: 0, skippedDuplicate: 0 });
  });
});
