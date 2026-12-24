import { randomUUID } from "node:crypto";
import type { DistributedEventType, RealtimeEnvelope } from "./event-schema.js";

export type EventBusMode = "local" | "redis";

export type ConnectionState =
  | "not_configured"
  | "connecting"
  | "ready"
  | "reconnecting"
  | "disconnected"
  | "error";

export interface RealtimeStatus {
  mode: EventBusMode;
  redisConfigured: boolean;
  connected: boolean;
  publisherStatus: ConnectionState;
  subscriberStatus: ConnectionState;
  lastConnectedAt: string | null;
  instanceId: string;
}

export type RealtimeEventHandler = (envelope: RealtimeEnvelope) => void;

export interface PublishEventInput {
  matchId: string;
  type: DistributedEventType;
  seq?: number;
  payload: Record<string, unknown>;
}

export interface RealtimeEventBus {
  readonly mode: EventBusMode;
  readonly instanceId: string;
  start(): Promise<void>;
  publish(input: PublishEventInput): Promise<void>;
  subscribe(handler: RealtimeEventHandler): () => void;
  onReconnect(handler: () => Promise<void> | void): () => void;
  getStatus(): RealtimeStatus;
  close(): Promise<void>;
}

/**
 * Explicit local-only single-instance event bus used when REDIS_URL is not configured.
 */
export class LocalEventBus implements RealtimeEventBus {
  readonly mode: EventBusMode = "local";
  readonly instanceId: string;
  private readonly handlers = new Set<RealtimeEventHandler>();

  constructor(instanceId: string = randomUUID()) {
    this.instanceId = instanceId;
  }

  start(): Promise<void> {
    return Promise.resolve();
  }

  publish(input: PublishEventInput): Promise<void> {
    const envelope: RealtimeEnvelope = {
      eventId: randomUUID(),
      matchId: input.matchId,
      type: input.type,
      ...(input.seq !== undefined ? { seq: input.seq } : {}),
      sourceInstanceId: this.instanceId,
      timestamp: new Date().toISOString(),
      payload: input.payload,
    };
    for (const handler of this.handlers) {
      handler(envelope);
    }
    return Promise.resolve();
  }

  subscribe(handler: RealtimeEventHandler): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }

  onReconnect(_handler: () => Promise<void> | void): () => void {
    return () => {};
  }

  getStatus(): RealtimeStatus {
    return {
      mode: "local",
      redisConfigured: false,
      connected: true,
      publisherStatus: "not_configured",
      subscriberStatus: "not_configured",
      lastConnectedAt: null,
      instanceId: this.instanceId,
    };
  }

  close(): Promise<void> {
    this.handlers.clear();
    return Promise.resolve();
  }
}
