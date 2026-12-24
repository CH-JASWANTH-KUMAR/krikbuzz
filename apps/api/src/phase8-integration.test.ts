import { createServer, type Server } from "node:http";
import { WebSocket } from "ws";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import {
  buildGroundedAnswer,
  extractGroundedContext,
  INSUFFICIENT_DATA_MESSAGE,
  validateNumericGrounding,
  type AiProvider,
} from "./modules/ai/provider.js";
import { DemoMatchSimulator } from "./modules/simulator/engine.js";
import { InMemoryRepository } from "./repositories/memory.js";
import { createLogger } from "./utils/logger.js";
import { MatchWebSocketHub } from "./websocket/hub.js";

function createTestAi(): AiProvider {
  return {
    isConfigured: () => true,
    moderateMessage: (text) =>
      Promise.resolve(
        /abuse|toxic/i.test(text)
          ? { allowed: false, reason: "Abusive content blocked." }
          : { allowed: true },
      ),
    generateBallCommentary: (ball) =>
      Promise.resolve(`${ball.bowlerName} to ${ball.batterName}: ${ball.totalRuns} run(s).`),
    answerMatchQuestion: (question, balls, currentInnings, options) =>
      Promise.resolve(
        buildGroundedAnswer(question, balls, currentInnings, options) ?? INSUFFICIENT_DATA_MESSAGE,
      ),
  };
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

function decodeWsData(raw: Buffer | ArrayBuffer | Buffer[]): string {
  if (Buffer.isBuffer(raw)) return raw.toString("utf8");
  if (Array.isArray(raw)) return Buffer.concat(raw).toString("utf8");
  return Buffer.from(raw).toString("utf8");
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx]!;
}

describe("Phase 8.0 — Continuous Demo Match Cycles & Prediction Isolation", () => {
  it("completes Innings 1 & 2, persists G2 summaries, rolls to cycle 2 with monotonic seq, and isolates predictions", async () => {
    const logger = createLogger("test");
    const repo = new InMemoryRepository();
    const server = createServer();
    const hub = new MatchWebSocketHub(server, repo, logger);
    const ai = createTestAi();
    const simulator = new DemoMatchSimulator(repo, hub, ai, logger, 1000, {
      enableAsyncAi: false,
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));

    try {
      const fan = await repo.createUser({
        email: "cyclefan@example.com",
        passwordHash: "hash",
        name: "Cycle Fan",
        role: "fan",
      });

      // Place a prediction for Cycle 1, Innings 1, Over 1 BEFORE any ball is emitted.
      const p1 = await repo.createPrediction({
        matchId: "demo",
        userId: fan.id,
        cycleNumber: 1,
        inningsNumber: 1,
        overNumber: 1,
        bucket: "11+",
      });
      expect(p1.cycleNumber).toBe(1);

      let match = await repo.ensureDemoMatch();
      let safety = 0;
      let sawInnings2 = false;

      // Drive the simulator until cycle 2 starts (up to 400 deliveries max).
      while ((match.cycleNumber ?? 1) === 1 && safety < 400) {
        await simulator.emitSingleDelivery("demo");
        match = (await repo.getMatchById("demo"))!;
        if (match.currentInnings === 2) sawInnings2 = true;
        safety += 1;
      }

      expect(sawInnings2).toBe(true);
      expect(match.cycleNumber).toBe(2);
      expect(match.currentInnings).toBe(1);
      expect(match.target).toBeNull();
      expect(match.status).toBe("live");

      const allBallsCycle1 = await repo.getBallsSince("demo", 0);
      expect(allBallsCycle1.length).toBeGreaterThan(20);
      const lastSeqBeforeCycle2 = allBallsCycle1[allBallsCycle1.length - 1]!.seq;

      // Strictly monotonic sequence numbers & max 10 wickets / max 20 overs invariants.
      for (let i = 1; i < allBallsCycle1.length; i += 1) {
        expect(allBallsCycle1[i]!.seq).toBe(allBallsCycle1[i - 1]!.seq + 1);
      }
      for (const inn of [1, 2]) {
        const innBalls = allBallsCycle1.filter((b) => b.inningsNumber === inn);
        const wickets = innBalls.filter((b) => b.isWicket).length;
        const legal = innBalls.filter((b) => b.isLegalDelivery).length;
        expect(wickets).toBeLessThanOrEqual(10);
        expect(legal).toBeLessThanOrEqual(120);
      }

      // Prediction for Cycle 2, Innings 1, Over 1 MUST succeed (isolated from Cycle 1).
      const p2 = await repo.createPrediction({
        matchId: "demo",
        userId: fan.id,
        cycleNumber: 2,
        inningsNumber: 1,
        overNumber: 1,
        bucket: "0-5",
      });
      expect(p2.cycleNumber).toBe(2);

      // Emit first ball of Cycle 2 — seq must continue monotonically!
      const nextBall = await simulator.emitSingleDelivery("demo");
      expect(nextBall.cycleNumber).toBe(2);
      expect(nextBall.seq).toBe(lastSeqBeforeCycle2 + 1);
      expect(nextBall.inningsNumber).toBe(1);
      expect(nextBall.overNumber).toBe(1);

      // Allow async G2 innings summaries to flush.
      await new Promise((resolve) => setTimeout(resolve, 25));
      const summaries = await repo.getInningsSummaries("demo", 1);
      expect(summaries.length).toBe(2);
      expect(summaries[0]!.highlights.length).toBe(3);
      expect(summaries[1]!.highlights.length).toBe(3);
    } finally {
      simulator.stop();
      await hub.close();
      await closeServer(server);
    }
  });
});

describe("Phase 8.0 — 50-Client WebSocket Fan-Out, Latency & Reconnect Replay", () => {
  it("delivers every ball to 50 simultaneous clients under 1s with lossless reconnect replay", async () => {
    const env = loadEnv({ NODE_ENV: "test", JWT_SECRET: "test-secret-phase8-12345678901234567890" });
    const logger = createLogger("test");
    const repo = new InMemoryRepository();
    const ai = createTestAi();
    const app = createApp(env, logger, { repo, ai });
    const server = createServer(app);
    const hub = new MatchWebSocketHub(server, repo, logger);
    const simulator = new DemoMatchSimulator(repo, hub, ai, logger, 1000, {
      enableAsyncAi: false,
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;
    const wsBase = `ws://127.0.0.1:${port}/ws?matchId=demo`;

    const CLIENT_COUNT = 50;
    const BROADCAST_ROUNDS = 6;
    const clients: WebSocket[] = [];
    const receivedSeqs: number[][] = Array.from({ length: CLIENT_COUNT }, () => []);
    const latenciesMs: number[] = [];

    try {
      // Connect 50 concurrent WebSocket clients.
      for (let i = 0; i < CLIENT_COUNT; i += 1) {
        const ws = new WebSocket(`${wsBase}&since=0`);
        ws.on("message", (raw) => {
          const msg = JSON.parse(decodeWsData(raw)) as {
            type?: string;
            seq?: number;
            timestamp?: string;
          };
          if (msg.type === "ball" && typeof msg.seq === "number") {
            receivedSeqs[i]!.push(msg.seq);
            if (msg.timestamp) {
              const latency = Date.now() - Date.parse(msg.timestamp);
              latenciesMs.push(Math.max(0, latency));
            }
          }
        });
        clients.push(ws);
      }
      await Promise.all(clients.map(waitForOpen));
      // Allow all 50 sockets to transition BUFFERING → LIVE.
      await new Promise((resolve) => setTimeout(resolve, 60));
      expect(hub.getRoomClientCount("demo")).toBe(CLIENT_COUNT);

      // Broadcast 6 real simulator deliveries.
      const emittedSeqs: number[] = [];
      for (let r = 0; r < BROADCAST_ROUNDS; r += 1) {
        const ball = await simulator.emitSingleDelivery("demo");
        emittedSeqs.push(ball.seq);
      }
      await new Promise((resolve) => setTimeout(resolve, 80));

      // Verify EVERY single one of the 50 clients received every ball in exact order with no dupes.
      for (let i = 0; i < CLIENT_COUNT; i += 1) {
        expect(receivedSeqs[i]).toEqual(emittedSeqs);
      }

      const sorted = [...latenciesMs].sort((a, b) => a - b);
      const avg = sorted.reduce((s, v) => s + v, 0) / Math.max(sorted.length, 1);
      const p95 = percentile(sorted, 95);
      const p99 = percentile(sorted, 99);
      const max = sorted[sorted.length - 1] ?? 0;

      console.info(
        `[50-CLIENT WS LOAD TEST] clients=${CLIENT_COUNT} balls=${BROADCAST_ROUNDS} deliveries=${sorted.length} avgMs=${avg.toFixed(2)} p95Ms=${p95} p99Ms=${p99} maxMs=${max}`,
      );
      expect(max).toBeLessThan(1000);

      // Disconnect 10 clients, emit 4 more balls, then reconnect with since=<lastSeq>.
      const disconnectIndices = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45];
      const lastSeqAtDisconnect = emittedSeqs[emittedSeqs.length - 1]!;
      for (const idx of disconnectIndices) {
        clients[idx]!.close();
      }
      await new Promise((resolve) => setTimeout(resolve, 50));

      for (let r = 0; r < 4; r += 1) {
        const ball = await simulator.emitSingleDelivery("demo");
        emittedSeqs.push(ball.seq);
      }

      const reconnected: WebSocket[] = [];
      for (const idx of disconnectIndices) {
        const ws = new WebSocket(`${wsBase}&since=${lastSeqAtDisconnect}`);
        ws.on("message", (raw) => {
          const msg = JSON.parse(decodeWsData(raw)) as { type?: string; seq?: number };
          if (msg.type === "ball" && typeof msg.seq === "number") {
            receivedSeqs[idx]!.push(msg.seq);
          }
        });
        reconnected.push(ws);
      }
      await Promise.all(reconnected.map(waitForOpen));
      await new Promise((resolve) => setTimeout(resolve, 80));

      // Emit 2 more live balls after reconnect to verify replay→live transition has zero gaps/dupes.
      for (let r = 0; r < 2; r += 1) {
        const ball = await simulator.emitSingleDelivery("demo");
        emittedSeqs.push(ball.seq);
      }
      await new Promise((resolve) => setTimeout(resolve, 80));

      for (const idx of disconnectIndices) {
        expect(receivedSeqs[idx]).toEqual(emittedSeqs);
      }

      for (const ws of reconnected) ws.close();
    } finally {
      for (const ws of clients) {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          ws.close();
        }
      }
      simulator.stop();
      await hub.close();
      await closeServer(server);
    }
  });
});

describe("Phase 8.0 — AI Grounding & Numeric Validation", () => {
  it("refuses unsupported questions and rejects hallucinated numbers", async () => {
    const repo = new InMemoryRepository();
    await repo.appendDelivery("demo", {
      inningsNumber: 1,
      batterName: "R. Menon",
      bowlerName: "T. Iqbal",
      runsBatter: 4,
      runsExtras: 0,
      extraType: "none",
      isWicket: false,
    });
    const balls = await repo.getBallsSince("demo", 0);

    const ctx = extractGroundedContext("Who is the top scorer?", balls, 1, { cycleNumber: 1 });
    expect(ctx).not.toBeNull();
    expect(validateNumericGrounding("R. Menon has scored 4 runs off 1 ball.", ctx!.allowedNumbers)).toBe(true);
    expect(validateNumericGrounding("R. Menon has scored 99 runs off 1 ball.", ctx!.allowedNumbers)).toBe(false);

    const unsupported = extractGroundedContext("Who will win the World Cup next year?", balls, 1, {
      cycleNumber: 1,
    });
    expect(unsupported).toBeNull();
    expect(buildGroundedAnswer("Who will win the World Cup next year?", balls, 1)).toBe(
      INSUFFICIENT_DATA_MESSAGE,
    );
  });
});
