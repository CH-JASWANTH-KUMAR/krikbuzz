import type { Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { WS_EVENTS } from "@krikbuzz/shared";
import type { PersistedBall } from "../modules/matches/scoring.js";
import type { RealtimeEventBus } from "../modules/realtime/event-bus.js";
import {
  DISTRIBUTED_EVENT_TYPES,
  type DistributedEventType,
  type RealtimeEnvelope,
} from "../modules/realtime/event-schema.js";
import type { ChatRecord, KrikbuzzRepository } from "../repositories/types.js";
import type { AppLogger } from "../utils/logger.js";

const DEFAULT_MAX_CONNECTIONS_PER_MATCH = 500;
const DEFAULT_MAX_BUFFER_EVENTS = 250;
const DEFAULT_BUFFERED_AMOUNT_WARN_BYTES = 256_000;
const DEFAULT_BUFFERED_AMOUNT_LIMIT_BYTES = 1_000_000;
const DEFAULT_HEARTBEAT_INTERVAL_MS = 30_000;

export interface MatchWebSocketHubOptions {
  maxConnectionsPerMatch?: number;
  maxBufferEvents?: number;
  bufferedAmountWarnBytes?: number;
  bufferedAmountLimitBytes?: number;
  heartbeatIntervalMs?: number;
}

export interface WebSocketHubMetrics {
  activeConnections: number;
  activeRooms: number;
  slowConsumerCount: number;
  backpressureDisconnects: number;
  peakBufferedAmountBytes: number;
  replayRecoveries: number;
  deliveryFailures: number;
}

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
  slowWarned: boolean;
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
  private readonly lastSeenBallSeq = new Map<string, number>();
  private readonly heartbeatTimer: NodeJS.Timeout;
  private readonly unsubscribeBus?: () => void;
  private readonly unsubscribeReconnect?: () => void;
  private readonly reconcilingMatches = new Set<string>();
  private readonly maxConnectionsPerMatch: number;
  private readonly maxBufferEvents: number;
  private readonly bufferedAmountWarnBytes: number;
  private readonly bufferedAmountLimitBytes: number;
  private slowConsumerCount = 0;
  private backpressureDisconnects = 0;
  private peakBufferedAmountBytes = 0;
  private replayRecoveries = 0;
  private deliveryFailures = 0;

  constructor(
    server: Server,
    private readonly repo: KrikbuzzRepository,
    private readonly logger: AppLogger,
    private readonly eventBus?: RealtimeEventBus,
    options: MatchWebSocketHubOptions = {},
  ) {
    this.maxConnectionsPerMatch =
      options.maxConnectionsPerMatch ?? DEFAULT_MAX_CONNECTIONS_PER_MATCH;
    this.maxBufferEvents = options.maxBufferEvents ?? DEFAULT_MAX_BUFFER_EVENTS;
    this.bufferedAmountWarnBytes =
      options.bufferedAmountWarnBytes ?? DEFAULT_BUFFERED_AMOUNT_WARN_BYTES;
    this.bufferedAmountLimitBytes =
      options.bufferedAmountLimitBytes ?? DEFAULT_BUFFERED_AMOUNT_LIMIT_BYTES;
    const heartbeatIntervalMs = options.heartbeatIntervalMs ?? DEFAULT_HEARTBEAT_INTERVAL_MS;

    this.wss = new WebSocketServer({
      server,
      path: "/ws",
      maxPayload: 64 * 1024,
    });

    this.wss.on("connection", (socket, req) => {
      void this.handleConnection(socket, req.url ?? "/ws");
    });

    if (this.eventBus) {
      this.unsubscribeBus = this.eventBus.subscribe((envelope) => {
        this.handleBusEnvelope(envelope);
      });
      this.unsubscribeReconnect = this.eventBus.onReconnect(() => {
        return this.reconcileActiveRooms();
      });
    }

    this.heartbeatTimer = setInterval(() => this.runHeartbeat(), heartbeatIntervalMs);
    this.heartbeatTimer.unref();
  }

  private handleBusEnvelope(envelope: RealtimeEnvelope): void {
    if (envelope.type === WS_EVENTS.BALL) {
      const seq = envelope.seq ?? (typeof envelope.payload.seq === "number" ? envelope.payload.seq : 0);
      const last = this.lastSeenBallSeq.get(envelope.matchId);
      if (last !== undefined && seq > last + 1) {
        this.logger.warn(
          { matchId: envelope.matchId, expectedSeq: last + 1, receivedSeq: seq },
          "Sequence gap detected — recovering missed balls from repository",
        );
        void this.recoverMissedBalls(envelope.matchId, last);
        return;
      }
      if (last !== undefined && seq <= last) {
        // Duplicate or stale ball event suppressed.
        return;
      }
      if (seq > 0) this.lastSeenBallSeq.set(envelope.matchId, seq);
      this.deliverBallWireLocally(envelope.matchId, envelope.payload as unknown as BallWireEvent);
      return;
    }

    this.deliverJsonLocally(envelope.matchId, envelope.payload);
  }

  private async recoverMissedBalls(matchId: string, sinceSeq: number): Promise<void> {
    if (this.reconcilingMatches.has(matchId)) return;
    this.reconcilingMatches.add(matchId);
    try {
      const missed = await this.repo.getBallsSince(matchId, sinceSeq);
      let recovered = 0;
      for (const ball of missed) {
        const last = this.lastSeenBallSeq.get(matchId) ?? sinceSeq;
        if (ball.seq <= last) continue;
        this.lastSeenBallSeq.set(matchId, ball.seq);
        this.deliverBallWireLocally(matchId, toBallWireEvent(ball));
        recovered += 1;
      }
      if (recovered > 0) {
        this.replayRecoveries += recovered;
        this.logger.info({ matchId, sinceSeq, recovered }, "Recovery completed");
      }
    } catch (err) {
      this.logger.error(
        { matchId, sinceSeq, error: err instanceof Error ? err.message : String(err) },
        "Ball recovery from repository failed",
      );
    } finally {
      this.reconcilingMatches.delete(matchId);
    }
  }

  async reconcileActiveRooms(): Promise<void> {
    const matchIds = [...this.rooms.keys()];
    for (const matchId of matchIds) {
      const room = this.rooms.get(matchId);
      if (!room || room.size === 0) continue;
      let minSeq = this.lastSeenBallSeq.get(matchId) ?? Infinity;
      for (const client of room) {
        if (client.lastSentSeq < minSeq) minSeq = client.lastSentSeq;
      }
      if (Number.isFinite(minSeq)) {
        await this.recoverMissedBalls(matchId, minSeq);
      }
    }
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
    if (room.size >= this.maxConnectionsPerMatch) {
      socket.close(1013, "Match room connection limit reached");
      return;
    }

    const client: ManagedClient = {
      socket,
      matchId,
      isAlive: true,
      slowWarned: false,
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

      const prevMax = this.lastSeenBallSeq.get(matchId);
      if (prevMax === undefined || client.lastSentSeq > prevMax) {
        this.lastSeenBallSeq.set(matchId, client.lastSentSeq);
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

  private sendRaw(client: ManagedClient, serialized: string): boolean {
    if (client.socket.readyState !== WebSocket.OPEN) return false;
    const buffered = client.socket.bufferedAmount;
    if (buffered > this.peakBufferedAmountBytes) {
      this.peakBufferedAmountBytes = buffered;
    }
    if (buffered > this.bufferedAmountLimitBytes) {
      this.backpressureDisconnects += 1;
      this.logger.warn(
        {
          matchId: client.matchId,
          bufferedAmountBytes: buffered,
          limitBytes: this.bufferedAmountLimitBytes,
        },
        "Closing slow WebSocket consumer due to backpressure limit",
      );
      client.socket.close(1013, "Slow consumer backpressure");
      this.removeClient(client);
      return false;
    }
    if (buffered > this.bufferedAmountWarnBytes && !client.slowWarned) {
      client.slowWarned = true;
      this.slowConsumerCount += 1;
      this.logger.warn(
        {
          matchId: client.matchId,
          bufferedAmountBytes: buffered,
          warnBytes: this.bufferedAmountWarnBytes,
        },
        "WebSocket consumer bufferedAmount crossed warning threshold",
      );
    } else if (buffered <= this.bufferedAmountWarnBytes && client.slowWarned) {
      client.slowWarned = false;
    }
    try {
      client.socket.send(serialized);
      return true;
    } catch (err) {
      this.deliveryFailures += 1;
      this.logger.warn(
        { matchId: client.matchId, error: err instanceof Error ? err.message : String(err) },
        "WebSocket send failed; isolating client",
      );
      try {
        client.socket.close(1011, "Delivery failure");
      } catch {
        // Socket may already be closing.
      }
      this.removeClient(client);
      return false;
    }
  }

  private sendEvent(client: ManagedClient, payload: unknown): boolean {
    return this.sendRaw(client, JSON.stringify(payload));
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

  private deliverBallWireLocally(matchId: string, wire: BallWireEvent): void {
    const room = this.rooms.get(matchId);
    if (!room || room.size === 0) return;

    // Serialize once for all LIVE subscribers to keep 50+ client fan-out fast.
    const serialized = JSON.stringify(wire);
    for (const client of room) {
      if (client.state === "BUFFERING") {
        if (client.buffer.length >= this.maxBufferEvents) {
          this.backpressureDisconnects += 1;
          client.socket.close(1013, "Replay buffer overflow - reconnect with last seq");
          this.removeClient(client);
          continue;
        }
        client.buffer.push(wire);
        continue;
      }

      if (wire.seq <= client.lastSentSeq) continue;
      if (this.sendRaw(client, serialized)) {
        client.lastSentSeq = wire.seq;
      }
    }
  }

  private deliverJsonLocally(matchId: string, payload: unknown): void {
    const room = this.rooms.get(matchId);
    if (!room || room.size === 0) return;
    const serialized = JSON.stringify(payload);
    for (const client of room) {
      this.sendRaw(client, serialized);
    }
  }

  broadcastBall(ball: PersistedBall): void {
    const wire = toBallWireEvent(ball);
    if (this.eventBus) {
      // Publish through event bus ONLY — subscriber delivers once to local room.
      void this.eventBus
        .publish({
          matchId: ball.matchId,
          type: WS_EVENTS.BALL,
          seq: ball.seq,
          payload: wire as unknown as Record<string, unknown>,
        })
        .catch(() => {
          // Error already logged by event bus; persisted ball stays authoritative in PostgreSQL.
        });
      return;
    }
    this.deliverBallWireLocally(ball.matchId, wire);
  }

  broadcastJson(matchId: string, payload: Record<string, unknown>): void {
    const eventType = typeof payload.type === "string" ? payload.type : "";
    const distributedTypes: ReadonlySet<string> = new Set<DistributedEventType>(
      DISTRIBUTED_EVENT_TYPES,
    );

    if (this.eventBus && distributedTypes.has(eventType)) {
      const seq = typeof payload.seq === "number" && payload.seq > 0 ? payload.seq : undefined;
      void this.eventBus
        .publish({
          matchId,
          type: eventType as DistributedEventType,
          seq,
          payload,
        })
        .catch(() => {
          // Error already logged by event bus.
        });
      return;
    }
    this.deliverJsonLocally(matchId, payload);
  }

  getRoomClientCount(matchId: string): number {
    return this.rooms.get(matchId)?.size ?? 0;
  }

  getMetrics(): WebSocketHubMetrics {
    let activeConnections = 0;
    for (const room of this.rooms.values()) {
      activeConnections += room.size;
    }
    return {
      activeConnections,
      activeRooms: this.rooms.size,
      slowConsumerCount: this.slowConsumerCount,
      backpressureDisconnects: this.backpressureDisconnects,
      peakBufferedAmountBytes: this.peakBufferedAmountBytes,
      replayRecoveries: this.replayRecoveries,
      deliveryFailures: this.deliveryFailures,
    };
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
    this.unsubscribeBus?.();
    this.unsubscribeReconnect?.();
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
