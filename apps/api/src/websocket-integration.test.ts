import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { WebSocket } from "ws";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { InMemoryRepository } from "./repositories/memory.js";
import { createLogger } from "./utils/logger.js";
import { MatchWebSocketHub } from "./websocket/hub.js";

interface BallFrame {
  type: string;
  seq: number;
}

function connectAndCollect(
  port: number,
  matchId: string,
  since: number,
): Promise<{ ws: WebSocket; seqs: number[]; waitForCount: (n: number) => Promise<number[]> }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=${matchId}&since=${since}`);
    const seqs: number[] = [];
    const waiters: Array<{ count: number; resolve: (s: number[]) => void }> = [];

    ws.on("message", (data: Buffer) => {
      const parsed = JSON.parse(data.toString("utf8")) as BallFrame;
      if (parsed.type === "ball") {
        seqs.push(parsed.seq);
        for (let i = waiters.length - 1; i >= 0; i -= 1) {
          const w = waiters[i]!;
          if (seqs.length >= w.count) {
            waiters.splice(i, 1);
            w.resolve([...seqs]);
          }
        }
      }
    });

    const waitForCount = (count: number) => {
      if (seqs.length >= count) return Promise.resolve([...seqs]);
      return new Promise<number[]>((res, rej) => {
        const timer = setTimeout(() => {
          rej(new Error(`Timed out waiting for ${count} events; got ${JSON.stringify(seqs)}`));
        }, 3000);
        waiters.push({
          count,
          resolve: (vals) => {
            clearTimeout(timer);
            res(vals);
          },
        });
      });
    };

    ws.once("open", () => resolve({ ws, seqs, waitForCount }));
    ws.once("error", reject);
  });
}

describe("WebSocket real-time replay & fan-out integration", () => {
  let server: Server;
  let hub: MatchWebSocketHub;
  let repo: InMemoryRepository;
  let port: number;

  beforeAll(async () => {
    repo = new InMemoryRepository();
    await repo.ensureDemoMatch();
    server = createServer();
    hub = new MatchWebSocketHub(server, repo, createLogger("test"));
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        port = (server.address() as AddressInfo).port;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await hub.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  async function emitBall(runs = 1) {
    const { ball } = await repo.appendDelivery("demo", {
      inningsNumber: 1,
      batterName: "R. Menon",
      bowlerName: "T. Iqbal",
      runsBatter: runs,
      runsExtras: 0,
      extraType: "none",
      isWicket: false,
    });
    hub.broadcastBall(ball);
    return ball;
  }

  it("replays missed balls in order with zero gaps or duplicates on reconnect", async () => {
    const clientA = await connectAndCollect(port, "demo", 0);
    const clientB = await connectAndCollect(port, "demo", 0);

    await emitBall(1); // seq 1
    await emitBall(4); // seq 2
    expect(await clientA.waitForCount(2)).toEqual([1, 2]);

    // Disconnect clientA while seq 3, 4, 5 are persisted & broadcast
    clientA.ws.close();
    await emitBall(0); // seq 3
    await emitBall(6); // seq 4
    await emitBall(2); // seq 5

    // Reconnect clientA with since=2 AND immediately emit seq 6 (replay-to-live boundary)
    const clientAReconnected = await connectAndCollect(port, "demo", 2);
    await emitBall(1); // seq 6

    expect(await clientAReconnected.waitForCount(4)).toEqual([3, 4, 5, 6]);
    expect(await clientB.waitForCount(6)).toEqual([1, 2, 3, 4, 5, 6]);

    clientAReconnected.ws.close();
    clientB.ws.close();
  });

  it("fans out to 10 simultaneous clients within 1 second", async () => {
    const clients = await Promise.all(
      Array.from({ length: 10 }, () => connectAndCollect(port, "demo", 6)),
    );

    const started = Date.now();
    await emitBall(4); // seq 7
    await emitBall(6); // seq 8
    const results = await Promise.all(clients.map((c) => c.waitForCount(2)));
    const elapsedMs = Date.now() - started;

    expect(elapsedMs).toBeLessThan(1000);
    for (const seqs of results) {
      expect(seqs).toEqual([7, 8]);
    }
    for (const c of clients) c.ws.close();
  });
});
