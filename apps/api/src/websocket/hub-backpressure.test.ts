import { createServer, type Server } from "node:http";
import { WebSocket } from "ws";
import { describe, expect, it, vi } from "vitest";
import { InMemoryRepository } from "../repositories/memory.js";
import { createLogger } from "../utils/logger.js";
import { MatchWebSocketHub } from "./hub.js";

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

function waitForClose(ws: WebSocket): Promise<number> {
  return new Promise((resolve) => {
    ws.once("close", (code) => resolve(code));
  });
}

function listen(server: Server): Promise<number> {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve(typeof addr === "object" && addr ? addr.port : 0);
    });
  });
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

describe("MatchWebSocketHub backpressure & broadcast efficiency", () => {
  it("disconnects slow consumers at hard limit without blocking healthy clients", async () => {
    const repo = new InMemoryRepository();
    const server = createServer();
    const logger = createLogger("test");
    const hub = new MatchWebSocketHub(server, repo, logger, undefined, {
      bufferedAmountWarnBytes: 100,
      bufferedAmountLimitBytes: 500,
    });
    const port = await listen(server);

    const healthyReceived: number[] = [];
    const healthy = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo&since=0`);
    const slow = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo&since=0`);

    healthy.on("message", (raw) => {
      const msg = JSON.parse(decodeWs(raw)) as { type?: string; seq?: number };
      if (msg.type === "ball" && typeof msg.seq === "number") healthyReceived.push(msg.seq);
    });

    await Promise.all([waitForOpen(healthy), waitForOpen(slow)]);
    await new Promise((r) => setTimeout(r, 80));

    // Simulate a slow consumer socket inside the room exceeding hard limit.
    const rooms = (hub as unknown as { rooms: Map<string, Set<{ socket: WebSocket }>> }).rooms;
    const room = [...(rooms.get("demo") ?? [])];
    expect(room).toHaveLength(2);
    const slowEntry = room[1]!;
    Object.defineProperty(slowEntry.socket, "bufferedAmount", { value: 900, configurable: true });
    const closePromise = waitForClose(slow);

    const spy = vi.spyOn(JSON, "stringify");
    const { ball } = await repo.appendDelivery("demo", {
      inningsNumber: 1,
      batterName: "R. Menon",
      bowlerName: "T. Iqbal",
      runsBatter: 4,
      runsExtras: 0,
      extraType: "none",
      isWicket: false,
    });
    hub.broadcastBall(ball);

    const closeCode = await closePromise;
    await new Promise((r) => setTimeout(r, 80));

    expect(closeCode).toBe(1013);
    expect(healthyReceived).toEqual([1]);
    expect(spy).toHaveBeenCalledTimes(1);
    const metrics = hub.getMetrics();
    expect(metrics.backpressureDisconnects).toBe(1);
    expect(metrics.peakBufferedAmountBytes).toBeGreaterThanOrEqual(900);
    expect(metrics.activeConnections).toBe(1);

    spy.mockRestore();
    healthy.close();
    await hub.close();
    await closeServer(server);
  });

  it("warns without disconnecting when bufferedAmount exceeds warn threshold only", async () => {
    const repo = new InMemoryRepository();
    const server = createServer();
    const hub = new MatchWebSocketHub(server, repo, createLogger("test"), undefined, {
      bufferedAmountWarnBytes: 100,
      bufferedAmountLimitBytes: 10_000,
    });
    const port = await listen(server);

    const client = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo&since=0`);
    const got: number[] = [];
    client.on("message", (raw) => {
      const msg = JSON.parse(decodeWs(raw)) as { type?: string; seq?: number };
      if (msg.type === "ball" && typeof msg.seq === "number") got.push(msg.seq);
    });
    await waitForOpen(client);
    await new Promise((r) => setTimeout(r, 60));

    const rooms = (hub as unknown as { rooms: Map<string, Set<{ socket: WebSocket }>> }).rooms;
    const entry = [...(rooms.get("demo") ?? [])][0]!;
    Object.defineProperty(entry.socket, "bufferedAmount", { value: 250, configurable: true });

    const { ball } = await repo.appendDelivery("demo", {
      inningsNumber: 1,
      batterName: "S. Verma",
      bowlerName: "T. Iqbal",
      runsBatter: 1,
      runsExtras: 0,
      extraType: "none",
      isWicket: false,
    });
    hub.broadcastBall(ball);
    await new Promise((r) => setTimeout(r, 80));

    expect(got).toEqual([1]);
    expect(hub.getMetrics().slowConsumerCount).toBe(1);
    expect(hub.getMetrics().backpressureDisconnects).toBe(0);

    client.close();
    await hub.close();
    await closeServer(server);
  });
});
