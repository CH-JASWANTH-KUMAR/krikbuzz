import type { Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { WS_EVENTS } from "@krikbuzz/shared";
import type { PersistedBall } from "../modules/matches/scoring.js";
import type { ChatRecord, KrikbuzzRepository } from "../repositories/types.js";
import type { AppLogger } from "../utils/logger.js";

const MAX_CONNECTIONS_PER_MATCH = 500;
const MAX_BUFFER_EVENTS = 250;
const MAX_BUFFERED_AMOUNT_BYTES = 1_000_000;
const HEARTBEAT_INTERVAL_MS = 30_000;

interface BallWireEvent {
  type: "ball";
  seq: number;
  matchId: string;
  cycleNumber?: number;
  innings: number;
  over: number;
  ballInOver: number;
  isLegalDelivery: boolean;
  batter: string;
  bowler: string;
  runsBatter: number;
  runsExtras: number;
  totalRuns: number;
  extraType: string;
  isWicket: boolean;
  commentary: string | null;
  timestamp: string;
}

interface ManagedClient {
  socket: WebSocket;
  matchId: string;
  isAlive: boolean;
  state: "BUFFERING" | "LIVE";
  lastSentSeq: number;
  buffer: BallWireEvent[];
}

export function toBallWireEvent(ball: PersistedBall): BallWireEvent {
  return {
    type: WS_EVENTS.BALL,
    seq: ball.seq,
    matchId: ball.matchId,
    cycleNumber: ball.cycleNumber ?? 1,
    innings: ball.inningsNumber,
    over: ball.overNumber,
    ballInOver: ball.legalBallInOver,
    isLegalDelivery: ball.isLegalDelivery,
    batter: ball.batterName,
    bowler: ball.bowlerName,
    runsBatter: ball.runsBatter,
    runsExtras: ball.runsExtras,
    totalRuns: ball.totalRuns,
    extraType: ball.extraType,
    isWicket: ball.isWicket,
    commentary: ball.commentary,
    timestamp: ball.createdAt.toISOString(),
  };
}

/**
 * Race-safe single-writer WebSocket hub implementing `/ws?matchId=<id>&since=<seq>`.
 *
 * Replay-to-live state machine per socket:
 * 1. Register socket in BUFFERING state BEFORE querying persisted history.
 * 2. Query persisted balls where seq > since ORDER BY seq ASC.
 * 3. Emit replay events sequentially, advancing lastSentSeq.
 * 4. Drain buffered live events strictly with seq > lastSentSeq (zero gaps / zero dupes).
 * 5. Transition to LIVE state for direct ordered forwarding.
 */
export class MatchWebSocketHub {
  private readonly wss: WebSocketServer;
  private readonly rooms = new Map<string, Set<ManagedClient>>();
  private readonly heartbeatTimer: NodeJS.Timeout;

  constructor(
    server: Server,
    private readonly repo: KrikbuzzRepository,
    private readonly logger: AppLogger,
  ) {
    this.wss = new WebSocketServer({
      server,
      path: "/ws",
      maxPayload: 64 * 1024,
    });

    this.wss.on("connection", (socket, req) => {
      void this.handleConnection(socket, req.url ?? "/ws");
    });

    this.heartbeatTimer = setInterval(() => this.runHeartbeat(), HEARTBEAT_INTERVAL_MS);
    this.heartbeatTimer.unref();
  }

  private async handleConnection(socket: WebSocket, rawUrl: string): Promise<void> {
    const parsed = new URL(rawUrl, "http://localhost");
    const matchId = parsed.searchParams.get("matchId")?.trim();
    const rawSince = parsed.searchParams.get("since") ?? "0";
    const since = Number(rawSince);

    if (!matchId || !Number.isInteger(since) || since < 0) {
      socket.send(
        JSON.stringify({
          type: WS_EVENTS.ERROR,
          code: "INVALID_QUERY",
          message: "Provide a valid matchId and non-negative integer since query parameter.",
        }),
      );
      socket.close(1008, "Invalid matchId or since parameter");
      return;
    }

    const room = this.rooms.get(matchId) ?? new Set<ManagedClient>();
    if (room.size >= MAX_CONNECTIONS_PER_MATCH) {
      socket.close(1013, "Match room connection limit reached");
      return;
    }

    const client: ManagedClient = {
      socket,
      matchId,
      isAlive: true,
      state: "BUFFERING",
      lastSentSeq: since,
      buffer: [],
    };

    room.add(client);
    this.rooms.set(matchId, room);

    socket.on("pong", () => {
      client.isAlive = true;
    });

    socket.on("close", () => {
      this.removeClient(client);
    });

    socket.on("error", (err) => {
      this.logger.warn({ err, matchId }, "WebSocket client error");
      this.removeClient(client);
    });

    try {
      // Step 2: Query persisted history while live arrivals buffer in client.buffer.
      const replayBalls = await this.repo.getBallsSince(matchId, since);
      if (socket.readyState !== WebSocket.OPEN) return;

      // Step 3: Emit replay in ascending seq order.
      for (const ball of replayBalls) {
        if (ball.seq <= client.lastSentSeq) continue;
        this.sendEvent(client, toBallWireEvent(ball));
        client.lastSentSeq = ball.seq;
      }

      // Step 4: Drain deduplicated buffered live events strictly > lastSentSeq.
      const pending = client.buffer
        .filter((ev) => ev.seq > client.lastSentSeq)
        .sort((a, b) => a.seq - b.seq);
      client.buffer = [];

      for (const ev of pending) {
        if (ev.seq <= client.lastSentSeq) continue;
        this.sendEvent(client, ev);
        client.lastSentSeq = ev.seq;
      }

      // Step 5: Transition to LIVE.
      client.state = "LIVE";
    } catch (err) {
      this.logger.error({ err, matchId, since }, "WebSocket replay failed");
      if (socket.readyState === WebSocket.OPEN) {
        socket.close(1011, "Replay failure");
      }
      this.removeClient(client);
    }
  }

  private sendRaw(client: ManagedClient, serialized: string): void {
    if (client.socket.readyState !== WebSocket.OPEN) return;
    if (client.socket.bufferedAmount > MAX_BUFFERED_AMOUNT_BYTES) {
      this.logger.warn({ matchId: client.matchId }, "Closing slow WebSocket consumer");
      client.socket.close(1013, "Slow consumer backpressure");
      this.removeClient(client);
      return;
    }
    client.socket.send(serialized);
  }

  private sendEvent(client: ManagedClient, payload: unknown): void {
    this.sendRaw(client, JSON.stringify(payload));
  }

  private removeClient(client: ManagedClient): void {
    const room = this.rooms.get(client.matchId);
    if (!room) return;
    room.delete(client);
    if (room.size === 0) this.rooms.delete(client.matchId);
  }

  private runHeartbeat(): void {
    for (const room of this.rooms.values()) {
      for (const client of room) {
        if (!client.isAlive) {
          client.socket.terminate();
          this.removeClient(client);
          continue;
        }
        client.isAlive = false;
        client.socket.ping();
      }
    }
  }

  broadcastBall(ball: PersistedBall): void {
    const room = this.rooms.get(ball.matchId);
    if (!room || room.size === 0) return;

    const wire = toBallWireEvent(ball);
    // Serialize once for all LIVE subscribers to keep 50+ client fan-out fast.
    const serialized = JSON.stringify(wire);
    for (const client of room) {
      if (client.state === "BUFFERING") {
        if (client.buffer.length >= MAX_BUFFER_EVENTS) {
          client.socket.close(1013, "Replay buffer overflow — reconnect with last seq");
          this.removeClient(client);
          continue;
        }
        client.buffer.push(wire);
        continue;
      }

      if (wire.seq <= client.lastSentSeq) continue;
      this.sendRaw(client, serialized);
      client.lastSentSeq = wire.seq;
    }
  }

  broadcastJson(matchId: string, payload: unknown): void {
    const room = this.rooms.get(matchId);
    if (!room || room.size === 0) return;
    const serialized = JSON.stringify(payload);
    for (const client of room) {
      this.sendRaw(client, serialized);
    }
  }

  getRoomClientCount(matchId: string): number {
    return this.rooms.get(matchId)?.size ?? 0;
  }

  broadcastChat(chat: ChatRecord): void {
    this.broadcastJson(chat.matchId, {
      type: WS_EVENTS.CHAT,
      id: chat.id,
      matchId: chat.matchId,
      userId: chat.userId,
      userName: chat.userName,
      text: chat.text,
      createdAt: chat.createdAt.toISOString(),
      timestamp: chat.createdAt.toISOString(),
    });
  }

  close(): Promise<void> {
    clearInterval(this.heartbeatTimer);
    for (const room of this.rooms.values()) {
      for (const client of room) {
        client.socket.terminate();
      }
    }
    this.rooms.clear();
    return new Promise((resolve) => {
      this.wss.close(() => resolve());
    });
  }
}
