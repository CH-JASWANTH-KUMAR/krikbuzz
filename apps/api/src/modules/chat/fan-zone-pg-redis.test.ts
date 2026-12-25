import { createServer, type Server } from "node:http";
import bcrypt from "bcryptjs";
import { Redis } from "ioredis";
import request from "supertest";
import { WebSocket } from "ws";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createDatabaseClient } from "@krikbuzz/database";
import { createApp } from "../../app.js";
import { loadEnv } from "../../config/env.js";
import { DrizzleRepository } from "../../repositories/postgres.js";
import { createLogger } from "../../utils/logger.js";
import { MatchWebSocketHub } from "../../websocket/hub.js";
import type { AiProvider } from "../ai/provider.js";
import { RedisEventBus } from "../realtime/redis-bus.js";

const TEST_DB_URL = process.env.TEST_DATABASE_URL;
const REDIS_URL = process.env.TEST_REDIS_URL ?? "redis://127.0.0.1:6379";

function decodeWs(raw: Buffer | ArrayBuffer | Buffer[]): string {
  if (Buffer.isBuffer(raw)) return raw.toString("utf8");
  if (Array.isArray(raw)) return Buffer.concat(raw).toString("utf8");
  return Buffer.from(raw).toString("utf8");
}

function waitForOpen(ws: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ws.readyState === WebSocket.OPEN) return resolve();
    ws.once("open", () => resolve());
    ws.once("error", reject);
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

const describeWithPg = TEST_DB_URL ? describe : describe.skip;

describeWithPg("Phase 8.17 — M5 Two-Account Fan Zone (Real PostgreSQL + Real Redis)", () => {
  const logger = createLogger("test");
  const appEnv = `test_m5_${Date.now()}`;
  const dbClient = createDatabaseClient(TEST_DB_URL!);
  const repo = new DrizzleRepository(dbClient);
  const cleanupEmails: string[] = [];

  afterAll(async () => {
    for (const email of cleanupEmails) {
      await dbClient.pool.query("DELETE FROM users WHERE email = $1", [email]);
    }
    const r = new Redis(REDIS_URL);
    const keys = await r.keys(`krikbuzz:${appEnv}:*`);
    if (keys.length > 0) await r.del(...keys);
    await r.quit();
    await repo.close();
  });

  it("delivers persisted two-account chat and ephemeral reactions across two API instances", async () => {
    await repo.ensureDemoMatch();
    const env = loadEnv({
      NODE_ENV: "test",
      APP_ENV: appEnv,
      REDIS_URL,
      DATABASE_URL: TEST_DB_URL!,
      JWT_SECRET: "m5-pg-redis-acceptance-secret-32chars!!",
    });

    const ai: AiProvider = {
      isConfigured: () => true,
      getModel: () => "gemini-3.5-flash-lite",
      moderateMessage: vi.fn().mockImplementation((text: string) =>
        Promise.resolve(
          /\bidiot\b/i.test(text)
            ? { allowed: false, reason: "Abusive language rejected." }
            : { allowed: true },
        ),
      ),
      generateBallCommentary: vi.fn(),
      answerMatchQuestion: vi.fn(),
    };

    const busA = new RedisEventBus({ redisUrl: REDIS_URL, appEnv, logger, instanceId: "m5-A" });
    const busB = new RedisEventBus({ redisUrl: REDIS_URL, appEnv, logger, instanceId: "m5-B" });
    await Promise.all([busA.start(), busB.start()]);

    const refs: { hubA?: MatchWebSocketHub; hubB?: MatchWebSocketHub } = {};
    const appA = createApp(env, logger, {
      repo,
      ai,
      eventBus: busA,
      get hub() {
        return refs.hubA;
      },
    });
    const appB = createApp(env, logger, {
      repo,
      ai,
      eventBus: busB,
      get hub() {
        return refs.hubB;
      },
    });
    const serverA = createServer(appA);
    const serverB = createServer(appB);
    const hubA = new MatchWebSocketHub(serverA, repo, logger, busA);
    const hubB = new MatchWebSocketHub(serverB, repo, logger, busB);
    refs.hubA = hubA;
    refs.hubB = hubB;

    await Promise.all([
      new Promise<void>((r) => serverA.listen(0, "127.0.0.1", () => r())),
      new Promise<void>((r) => serverB.listen(0, "127.0.0.1", () => r())),
    ]);
    const portA = (serverA.address() as { port: number }).port;
    const portB = (serverB.address() as { port: number }).port;

    const emailA = `m5_a_${Date.now()}@example.com`;
    const emailB = `m5_b_${Date.now()}@example.com`;
    cleanupEmails.push(emailA, emailB);

    const wsA = new WebSocket(`ws://127.0.0.1:${portA}/ws?matchId=demo&since=0`);
    const wsB = new WebSocket(`ws://127.0.0.1:${portB}/ws?matchId=demo&since=0`);
    const eventsA: Array<Record<string, unknown>> = [];
    const eventsB: Array<Record<string, unknown>> = [];

    wsA.on("message", (raw) => {
      eventsA.push(JSON.parse(decodeWs(raw)) as Record<string, unknown>);
    });
    wsB.on("message", (raw) => {
      eventsB.push(JSON.parse(decodeWs(raw)) as Record<string, unknown>);
    });

    try {
      await Promise.all([waitForOpen(wsA), waitForOpen(wsB)]);

      const signupA = await request(appA)
        .post("/api/auth/signup")
        .send({ email: emailA, password: "password123", name: "Jaswanth M5" });
      const signupB = await request(appB)
        .post("/api/auth/signup")
        .send({ email: emailB, password: "password123", name: "Ramu M5" });
      expect(signupA.status).toBe(201);
      expect(signupB.status).toBe(201);

      const tokenA = (signupA.body as { token: string }).token;
      const tokenB = (signupB.body as { token: string }).token;
      const idA = (signupA.body as { user: { id: string } }).user.id;

      // Also verify bcrypt password round-trip login works on real Postgres
      const loginCheck = await bcrypt.compare("password123", (await repo.findUserByEmail(emailA))!.passwordHash);
      expect(loginCheck).toBe(true);

      // Baseline chat count in PostgreSQL before test messages.
      const beforeRows = await dbClient.pool.query(
        "SELECT count(*)::int AS cnt FROM chat_messages WHERE match_id = 'demo'",
      );
      const baseCount = (beforeRows.rows[0] as { cnt: number }).cnt;

      // 1. Account A sends a benign message via App A -> persisted & pushed to B via Redis.
      const msgARes = await request(appA)
        .post("/api/matches/demo/chat")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({ text: "What a cover drive from Jaswanth!" });
      expect(msgARes.status).toBe(201);
      const msgAId = (msgARes.body as { message: { id: string } }).message.id;

      // 2. Account B replies via App B -> persisted & pushed to A via Redis.
      const msgBRes = await request(appB)
        .post("/api/matches/demo/chat")
        .set("Authorization", `Bearer ${tokenB}`)
        .send({ text: "Classic timing!" });
      expect(msgBRes.status).toBe(201);
      const msgBId = (msgBRes.body as { message: { id: string } }).message.id;

      // 3. Abusive message rejected with 422 and NOT persisted.
      const rejected = await request(appA)
        .post("/api/matches/demo/chat")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({ text: "You idiot" });
      expect(rejected.status).toBe(422);

      // 4. Ephemeral reaction sent by A -> pushed to B via Redis, ZERO rows in chat_messages.
      const rxRes = await request(appA)
        .post("/api/matches/demo/reactions")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({ reaction: "fire" });
      expect(rxRes.status).toBe(202);

      await new Promise((r) => setTimeout(r, 150));

      expect(eventsB.some((e) => e.type === "chat" && e.id === msgAId)).toBe(true);
      expect(eventsA.some((e) => e.type === "chat" && e.id === msgBId)).toBe(true);
      expect(eventsB.some((e) => e.type === "chat.reaction" && e.reaction === "fire")).toBe(true);

      // Confirm EXACTLY 2 rows added in PostgreSQL (no rejected msg, no reaction row).
      const afterRows = await dbClient.pool.query(
        "SELECT count(*)::int AS cnt FROM chat_messages WHERE match_id = 'demo'",
      );
      expect((afterRows.rows[0] as { cnt: number }).cnt).toBe(baseCount + 2);

      // 5. Delete User A from PostgreSQL while holding a valid JWT -> 401 AUTH_SESSION_INVALID.
      await dbClient.pool.query("DELETE FROM users WHERE id = $1", [idA]);
      const staleRes = await request(appA)
        .post("/api/matches/demo/chat")
        .set("Authorization", `Bearer ${tokenA}`)
        .send({ text: "Should be blocked cleanly" });
      expect(staleRes.status).toBe(401);
      expect((staleRes.body as { error: { code: string } }).error.code).toBe("AUTH_SESSION_INVALID");
    } finally {
      wsA.close();
      wsB.close();
      await hubA.close();
      await hubB.close();
      await busA.close();
      await busB.close();
      await closeServer(serverA);
      await closeServer(serverB);
    }
  });
});
