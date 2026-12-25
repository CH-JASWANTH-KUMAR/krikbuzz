import { createServer, type Server } from "node:http";
import { Redis } from "ioredis";
import request from "supertest";
import { WebSocket } from "ws";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import {
  buildGroundedAnswer,
  INSUFFICIENT_DATA_MESSAGE,
  type AiProvider,
} from "./modules/ai/provider.js";
import { LocalEventBus } from "./modules/realtime/event-bus.js";
import { getMatchChannel } from "./modules/realtime/event-schema.js";
import { RedisEventBus } from "./modules/realtime/redis-bus.js";
import { DemoMatchSimulator } from "./modules/simulator/engine.js";
import { InMemoryRepository } from "./repositories/memory.js";
import { createLogger } from "./utils/logger.js";
import { MatchWebSocketHub } from "./websocket/hub.js";

const REDIS_URL = process.env.TEST_REDIS_URL ?? "redis://127.0.0.1:6379";

function createTestAi(): AiProvider {
  return {
    isConfigured: () => true,
    moderateMessage: () => Promise.resolve({ allowed: true }),
    generateBallCommentary: (ball) =>
      Promise.resolve(`${ball.bowlerName} to ${ball.batterName}: ${ball.totalRuns} run(s).`),
    answerMatchQuestion: (q, b, inn, opts) =>
      Promise.resolve(buildGroundedAnswer(q, b, inn, opts) ?? INSUFFICIENT_DATA_MESSAGE),
  };
}

function decodeWsData(raw: Buffer | ArrayBuffer | Buffer[]): string {
  if (Buffer.isBuffer(raw)) return raw.toString("utf8");
  if (Array.isArray(raw)) return Buffer.concat(raw).toString("utf8");
  return Buffer.from(raw).toString("utf8");
}

function waitForOpen(ws: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ws.readyState === WebSocket.OPEN) {
      resolve();
      return;
    }
    ws.once("open", () => resolve());
    ws.once("error", reject);
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx]!;
}

describe("G1 — Two-Instance Redis Pub/Sub Integration", () => {
  it("broadcasts persisted balls and all match events across two independent API instances without duplicates", async () => {
    const logger = createLogger("test");
    const appEnv = `test_${Date.now()}`;
    const env = loadEnv({
      NODE_ENV: "test",
      APP_ENV: appEnv,
      REDIS_URL,
      JWT_SECRET: "redis-test-secret-with-plenty-of-length-123456",
    });

    // Shared authoritative repository (representing shared PostgreSQL).
    const sharedRepo = new InMemoryRepository();
    await sharedRepo.ensureDemoMatch();
    const ai = createTestAi();

    const busA = new RedisEventBus({ redisUrl: REDIS_URL, appEnv, logger, instanceId: "api-A" });
    const busB = new RedisEventBus({ redisUrl: REDIS_URL, appEnv, logger, instanceId: "api-B" });
    await Promise.all([busA.start(), busB.start()]);

    const appA = createApp(env, logger, { repo: sharedRepo, ai, eventBus: busA });
    const appB = createApp(env, logger, { repo: sharedRepo, ai, eventBus: busB });
    const serverA = createServer(appA);
    const serverB = createServer(appB);
    const hubA = new MatchWebSocketHub(serverA, sharedRepo, logger, busA);
    const hubB = new MatchWebSocketHub(serverB, sharedRepo, logger, busB);
    const simulatorA = new DemoMatchSimulator(sharedRepo, hubA, ai, logger, 1000, {
      enableAsyncAi: false,
    });

    await Promise.all([
      new Promise<void>((r) => serverA.listen(0, "127.0.0.1", () => r())),
      new Promise<void>((r) => serverB.listen(0, "127.0.0.1", () => r())),
    ]);

    const portA = (serverA.address() as { port: number }).port;
    const portB = (serverB.address() as { port: number }).port;

    const CLIENTS_PER_INSTANCE = 10;
    const clientsA: WebSocket[] = [];
    const clientsB: WebSocket[] = [];
    const seqsA: number[][] = Array.from({ length: CLIENTS_PER_INSTANCE }, () => []);
    const seqsB: number[][] = Array.from({ length: CLIENTS_PER_INSTANCE }, () => []);
    const eventTypesB = new Set<string>();
    const crossInstanceLatencies: number[] = [];

    try {
      // Verify /api/health contract is unchanged and /api/ready reports Redis ready.
      const health = await request(appA).get("/api/health");
      expect(health.status).toBe(200);
      expect(health.body).toEqual({ status: "ok" });

      const ready = await request(appB).get("/api/ready");
      expect(ready.status).toBe(200);
      expect((ready.body as { ready: boolean }).ready).toBe(true);
      expect((ready.body as { realtime: { mode: string; connected: boolean } }).realtime.mode).toBe("redis");
      expect((ready.body as { realtime: { mode: string; connected: boolean } }).realtime.connected).toBe(true);

      // Connect 10 clients to A and 10 clients to B.
      for (let i = 0; i < CLIENTS_PER_INSTANCE; i += 1) {
        const wsA = new WebSocket(`ws://127.0.0.1:${portA}/ws?matchId=demo&since=0`);
        wsA.on("message", (raw) => {
          const msg = JSON.parse(decodeWsData(raw)) as { type?: string; seq?: number };
          if (msg.type === "ball" && typeof msg.seq === "number") seqsA[i]!.push(msg.seq);
        });
        clientsA.push(wsA);

        const wsB = new WebSocket(`ws://127.0.0.1:${portB}/ws?matchId=demo&since=0`);
        wsB.on("message", (raw) => {
          const msg = JSON.parse(decodeWsData(raw)) as {
            type?: string;
            seq?: number;
            timestamp?: string;
          };
          if (msg.type) eventTypesB.add(msg.type);
          if (msg.type === "ball" && typeof msg.seq === "number") {
            seqsB[i]!.push(msg.seq);
            if (msg.timestamp) {
              crossInstanceLatencies.push(Math.max(0, Date.now() - Date.parse(msg.timestamp)));
            }
          }
        });
        clientsB.push(wsB);
      }

      await Promise.all([...clientsA, ...clientsB].map(waitForOpen));
      await new Promise((r) => setTimeout(r, 80));

      // Emit 7 deliveries (OUTCOMES index 5 is a wide, so 7 ticks completes Over 1 legal ball 6).
      const emittedSeqs: number[] = [];
      for (let i = 0; i < 7; i += 1) {
        const ball = await simulatorA.emitSingleDelivery("demo");
        emittedSeqs.push(ball.seq);
      }
      // Also emit commentary & chat through A and verify they arrive on B.
      hubA.broadcastJson("demo", {
        type: "commentary",
        matchId: "demo",
        seq: emittedSeqs[0]!,
        commentary: "Crisp shot through the covers.",
      });
      hubA.broadcastJson("demo", {
        type: "chat",
        id: "chat-1",
        matchId: "demo",
        userId: "u1",
        userName: "Fan",
        text: "What an over!",
        createdAt: new Date().toISOString(),
        timestamp: new Date().toISOString(),
      });
      hubA.broadcastJson("demo", {
        type: "chat.reaction",
        id: "rx-1",
        matchId: "demo",
        reaction: "fire",
        userName: "Fan",
        timestamp: new Date().toISOString(),
      });

      await new Promise((r) => setTimeout(r, 150));

      // Assert EVERY client on both A and B received exact sequence with zero duplicates.
      for (let i = 0; i < CLIENTS_PER_INSTANCE; i += 1) {
        expect(seqsA[i]).toEqual(emittedSeqs);
        expect(seqsB[i]).toEqual(emittedSeqs);
      }

      expect(eventTypesB.has("ball")).toBe(true);
      expect(eventTypesB.has("commentary")).toBe(true);
      expect(eventTypesB.has("chat")).toBe(true);
      expect(eventTypesB.has("chat.reaction")).toBe(true);
      expect(eventTypesB.has("prediction.lock")).toBe(true);
      expect(eventTypesB.has("leaderboard")).toBe(true);

      const sorted = [...crossInstanceLatencies].sort((a, b) => a - b);
      const avg = sorted.reduce((s, v) => s + v, 0) / Math.max(sorted.length, 1);
      const p95 = percentile(sorted, 95);
      const max = sorted[sorted.length - 1] ?? 0;
      console.info(
        `[2-INSTANCE REDIS PUB/SUB] clientsA=10 clientsB=10 balls=6 crossDeliveries=${sorted.length} avgMs=${avg.toFixed(2)} p95Ms=${p95} maxMs=${max}`,
      );
      expect(max).toBeLessThan(1000);

      // Invalid Redis message must be rejected safely without crashing subscribers.
      const rawPub = new Redis(REDIS_URL);
      try {
        const ch = getMatchChannel(appEnv, "demo");
        await rawPub.publish(ch, "{not-valid-json");
        await rawPub.publish(ch, JSON.stringify({ foo: "bar" }));
      } finally {
        await rawPub.quit();
      }
      await new Promise((r) => setTimeout(r, 50));

      // Subscriber recovery test: pause B's subscriber, emit 2 balls on A, then reconcile B.
      await busB.getSubscriberForTesting().punsubscribe();
      for (let i = 0; i < 2; i += 1) {
        const ball = await simulatorA.emitSingleDelivery("demo");
        emittedSeqs.push(ball.seq);
      }
      await new Promise((r) => setTimeout(r, 80));

      // Reconnect B's subscription and reconcile from authoritative repository.
      await busB.start().catch(() => {});
      await hubB.reconcileActiveRooms();
      await new Promise((r) => setTimeout(r, 100));

      for (let i = 0; i < CLIENTS_PER_INSTANCE; i += 1) {
        expect(seqsB[i]).toEqual(emittedSeqs);
      }
    } finally {
      for (const ws of [...clientsA, ...clientsB]) {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) ws.close();
      }
      simulatorA.stop();
      await hubA.close();
      await hubB.close();
      await busA.close();
      await busB.close();
      await closeServer(serverA);
      await closeServer(serverB);
    }
  });

  it("supports explicit local-only mode when Redis is not configured", async () => {
    const logger = createLogger("test");
    const env = loadEnv({
      NODE_ENV: "development",
      REDIS_REQUIRED: "false",
    });
    const localBus = new LocalEventBus("local-1");
    await localBus.start();
    const app = createApp(env, logger, { eventBus: localBus });

    const ready = await request(app).get("/api/ready");
    expect(ready.status).toBe(200);
    expect((ready.body as { realtime: { mode: string; redisConfigured: boolean } }).realtime.mode).toBe("local");
    expect((ready.body as { realtime: { mode: string; redisConfigured: boolean } }).realtime.redisConfigured).toBe(false);
    await localBus.close();
  });
});
