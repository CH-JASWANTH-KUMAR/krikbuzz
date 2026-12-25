import bcrypt from "bcryptjs";
import { Redis } from "ioredis";
import request from "supertest";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../../app.js";
import { loadEnv } from "../../config/env.js";
import { InMemoryRepository } from "../../repositories/memory.js";
import { createLogger } from "../../utils/logger.js";
import { signAccessToken } from "../auth/jwt.js";
import type { AiProvider } from "./provider.js";
import { RedisAiQuotaStore } from "./redis-quota-store.js";

const REDIS_URL = process.env.TEST_REDIS_URL ?? "redis://127.0.0.1:6379";

describe("Phase 8.16.1 — Two-instance Express app Redis quota runtime integration", () => {
  const ns = `test_runtime_quota_${Date.now()}`;
  const redisA = new Redis(REDIS_URL);
  const redisB = new Redis(REDIS_URL);

  afterAll(async () => {
    const keys = await redisA.keys(`krikbuzz:${ns}:*`);
    if (keys.length > 0) await redisA.del(...keys);
    await redisA.quit();
    await redisB.quit();
  });

  it("shares reservations and 429 circuit-breaker cooldowns across App A and App B via real Redis", async () => {
    const jwtSecret = "runtime-redis-quota-test-secret-32chars!";
    const env = loadEnv({ NODE_ENV: "test", JWT_SECRET: jwtSecret, APP_ENV: ns });
    const logger = createLogger("test");
    const repo = new InMemoryRepository();
    await repo.ensureDemoMatch();

    const admin = await repo.createUser({
      email: "admin@example.com",
      passwordHash: await bcrypt.hash("password123", 4),
      name: "Admin",
      role: "admin",
    });
    const fan = await repo.createUser({
      email: "fan@example.com",
      passwordHash: await bcrypt.hash("password123", 4),
      name: "Fan",
      role: "fan",
    });

    const adminToken = await signAccessToken(
      { sub: admin.id, email: admin.email, name: admin.name, role: "admin" },
      jwtSecret,
    );
    const fanToken = await signAccessToken(
      { sub: fan.id, email: fan.email, name: fan.name, role: "fan" },
      jwtSecret,
    );

    const quotaCfg = {
      model: "gemini-3.5-flash-lite",
      dailyLimit: 20,
      interactiveReserve: 5,
      commentaryEnabled: false,
    };
    const storeA = new RedisAiQuotaStore(redisA, quotaCfg, ns);
    const storeB = new RedisAiQuotaStore(redisB, quotaCfg, ns);

    const modA = vi.fn().mockResolvedValueOnce({ allowed: true });
    const modB = vi.fn().mockResolvedValue({ allowed: true });

    const aiA: AiProvider = {
      isConfigured: () => true,
      getModel: () => "gemini-3.5-flash-lite",
      moderateMessage: modA,
      generateBallCommentary: vi.fn(),
      answerMatchQuestion: vi.fn(),
    };
    const aiB: AiProvider = {
      isConfigured: () => true,
      getModel: () => "gemini-3.5-flash-lite",
      moderateMessage: modB,
      generateBallCommentary: vi.fn(),
      answerMatchQuestion: vi.fn(),
    };

    const appA = createApp(env, logger, { repo, ai: aiA, aiQuotaStore: storeA });
    const appB = createApp(env, logger, { repo, ai: aiB, aiQuotaStore: storeB });

    // 1. Fan posts a clean message through App A -> reserves 1 moderation hit in Redis.
    const ok = await request(appA)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "What a cover drive!" });
    expect(ok.status).toBe(201);

    // 2. App B's admin AI status endpoint immediately reflects App A's Redis reservation.
    const statusB = await request(appB)
      .get("/api/admin/ai/status")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(statusB.status).toBe(200);
    expect((statusB.body as { quotaMode: string }).quotaMode).toBe("redis");
    expect((statusB.body as { quota: { usedToday: number } }).quota.usedToday).toBe(1);
    expect(
      (statusB.body as { quota: { requestsByFeature: { moderation: number } } }).quota
        .requestsByFeature.moderation,
    ).toBe(1);

    // 3. Gemini returns 429 on App A -> opens shared circuit breaker in Redis.
    modA.mockRejectedValueOnce({ status: 429, message: "Quota exceeded. Please retry in 60s" });
    const hit429 = await request(appA)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "Second message triggering 429" });
    expect(hit429.status).toBe(503);
    expect((hit429.body as { error: { code: string } }).error.code).toBe("MODERATION_RATE_LIMITED");

    // 4. App B is IMMEDIATELY blocked by shared Redis circuit breaker — modB is NEVER called!
    const blockedB = await request(appB)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "Blocked on B before Gemini" });
    expect(blockedB.status).toBe(503);
    expect((blockedB.body as { error: { code: string } }).error.code).toBe("MODERATION_RATE_LIMITED");
    expect(modB).not.toHaveBeenCalled();
  });
});
