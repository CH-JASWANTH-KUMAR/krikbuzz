import { Redis } from "ioredis";
import { afterAll, describe, expect, it } from "vitest";
import { RedisAiQuotaStore } from "./redis-quota-store.js";

const REDIS_URL = process.env.TEST_REDIS_URL ?? "redis://127.0.0.1:6379";

describe("Phase 8.16 — Real Two-Instance Redis Gemini Quota Coordination", () => {
  const ns = `test_quota_${Date.now()}`;
  const redisA = new Redis(REDIS_URL);
  const redisB = new Redis(REDIS_URL);

  afterAll(async () => {
    const keys = await redisA.keys(`krikbuzz:${ns}:*`);
    if (keys.length > 0) await redisA.del(...keys);
    await redisA.quit();
    await redisB.quit();
  });

  it("shares quota atomically across two instances and never exceeds dailyLimit under concurrency", async () => {
    const cfg = {
      model: "gemini-3.5-flash-lite",
      dailyLimit: 6,
      interactiveReserve: 2,
      commentaryEnabled: true,
    };
    const storeA = new RedisAiQuotaStore(redisA, cfg, ns);
    const storeB = new RedisAiQuotaStore(redisB, cfg, ns);

    // Fire 12 concurrent reservations across A and B for a limit of 6.
    const results = await Promise.all(
      Array.from({ length: 12 }, (_, i) =>
        (i % 2 === 0 ? storeA : storeB).tryReserve("moderation"),
      ),
    );
    const allowedCount = results.filter((r) => r.allowed).length;
    expect(allowedCount).toBe(6);

    const snapA = await storeA.getSnapshot();
    const snapB = await storeB.getSnapshot();
    expect(snapA.usedToday).toBe(6);
    expect(snapB.usedToday).toBe(6);
    expect(snapA.remainingToday).toBe(0);
    expect(snapB.remainingToday).toBe(0);
  });

  it("propagates 429 cooldown from instance A to instance B and respects expiry", async () => {
    const ns2 = `${ns}_cb`;
    const cfg = {
      model: "gemini-3.5-flash-lite",
      dailyLimit: 100,
      interactiveReserve: 20,
      commentaryEnabled: true,
    };
    const storeA = new RedisAiQuotaStore(redisA, cfg, ns2);
    const storeB = new RedisAiQuotaStore(redisB, cfg, ns2);

    const t0 = Date.now();
    await storeA.recordFailure(
      { status: 429, category: "rate_limited", retryable: true, message: "Rate limit" },
      "Please retry in 30s",
      t0,
    );

    // Instance B immediately observes cooldown opened by A.
    const blocked = await storeB.tryReserve("moderation", t0 + 5_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("circuit_open");

    // Once cooldown expires, B recovers cleanly.
    const recovered = await storeB.tryReserve("moderation", t0 + 31_000);
    expect(recovered.allowed).toBe(true);

    const cleanup = await redisA.keys(`krikbuzz:${ns2}:*`);
    if (cleanup.length > 0) await redisA.del(...cleanup);
  });

  it("enforces interactive reserve so commentary cannot starve moderation", async () => {
    const ns3 = `${ns}_res`;
    const cfg = {
      model: "gemini-3.5-flash-lite",
      dailyLimit: 5,
      interactiveReserve: 2,
      commentaryEnabled: true,
    };
    const storeA = new RedisAiQuotaStore(redisA, cfg, ns3);
    const storeB = new RedisAiQuotaStore(redisB, cfg, ns3);

    // First 3 commentary calls allowed (remaining goes 5 -> 4 -> 3 -> 2).
    for (let i = 0; i < 3; i += 1) {
      expect((await storeA.tryReserve("commentary")).allowed).toBe(true);
    }

    // 4th commentary call blocked on instance B (remaining === reserve === 2).
    const commBlocked = await storeB.tryReserve("commentary");
    expect(commBlocked.allowed).toBe(false);
    expect(commBlocked.reason).toBe("reserved_for_interactive");

    // Moderation and Ask Match remain allowed on instance B!
    expect((await storeB.tryReserve("moderation")).allowed).toBe(true);
    expect((await storeB.tryReserve("ask_match")).allowed).toBe(true);

    const cleanup = await redisA.keys(`krikbuzz:${ns3}:*`);
    if (cleanup.length > 0) await redisA.del(...cleanup);
  });

  it("fails closed when Redis is unavailable (never assumes full quota)", async () => {
    const brokenRedis = {
      eval: () => Promise.reject(new Error("Connection refused")),
    } as unknown as Redis;
    const store = new RedisAiQuotaStore(
      brokenRedis,
      { model: "gemini-3.5-flash-lite", dailyLimit: 500, interactiveReserve: 150, commentaryEnabled: false },
      ns,
    );

    const res = await store.tryReserve("moderation");
    expect(res.allowed).toBe(false);
    expect(res.reason).toBe("redis_unavailable");
  });
});
