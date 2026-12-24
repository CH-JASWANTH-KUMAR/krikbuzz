import { randomUUID } from "node:crypto";
import { Redis } from "ioredis";
import type { AppLogger } from "../../utils/logger.js";
import type {
  ConnectionState,
  PublishEventInput,
  RealtimeEventBus,
  RealtimeEventHandler,
  RealtimeStatus,
} from "./event-bus.js";
import {
  getMatchChannel,
  getMatchChannelPattern,
  realtimeEnvelopeSchema,
  type RealtimeEnvelope,
} from "./event-schema.js";

const MAX_SEEN_EVENT_IDS = 5_000;
const MAX_RETRY_DELAY_MS = 3_000;

export interface RedisEventBusOptions {
  redisUrl: string;
  appEnv: string;
  logger: AppLogger;
  instanceId?: string;
}

/**
 * Redis Pub/Sub event bus for multi-instance WebSocket fan-out.
 *
 * Uses one dedicated publisher connection and one dedicated subscriber connection.
 * When Redis is enabled, `publish()` ONLY publishes to Redis; the publisher's own
 * subscriber connection receives the message and forwards it to the local hub once,
 * preventing duplicate broadcasts.
 */
export class RedisEventBus implements RealtimeEventBus {
  readonly mode = "redis" as const;
  readonly instanceId: string;

  private readonly publisher: Redis;
  private readonly subscriber: Redis;
  private readonly channelPattern: string;
  private readonly handlers = new Set<RealtimeEventHandler>();
  private readonly reconnectHandlers = new Set<() => Promise<void> | void>();
  private readonly seenEventIds = new Set<string>();
  private readonly appEnv: string;
  private readonly logger: AppLogger;

  private publisherStatus: ConnectionState = "connecting";
  private subscriberStatus: ConnectionState = "connecting";
  private lastConnectedAt: string | null = null;
  private hasSubscribedOnce = false;
  private closing = false;

  constructor(options: RedisEventBusOptions) {
    this.instanceId = options.instanceId ?? randomUUID();
    this.appEnv = options.appEnv;
    this.logger = options.logger;
    this.channelPattern = getMatchChannelPattern(options.appEnv);

    const retryStrategy = (times: number) => {
      if (this.closing) return null;
      return Math.min(100 * 2 ** Math.min(times, 5), MAX_RETRY_DELAY_MS);
    };

    const baseConfig = {
      lazyConnect: true,
      enableReadyCheck: true,
      maxRetriesPerRequest: 2,
      retryStrategy,
    };

    this.publisher = new Redis(options.redisUrl, baseConfig);
    this.subscriber = new Redis(options.redisUrl, baseConfig);

    this.attachLifecycleListeners(this.publisher, "publisher");
    this.attachLifecycleListeners(this.subscriber, "subscriber");

    this.subscriber.on("pmessage", (_pattern, channel, rawMessage) => {
      this.handleIncomingMessage(channel, rawMessage);
    });
  }

  private attachLifecycleListeners(client: Redis, role: "publisher" | "subscriber"): void {
    const setState = (state: ConnectionState) => {
      if (role === "publisher") this.publisherStatus = state;
      else this.subscriberStatus = state;
    };

    client.on("ready", () => {
      setState("ready");
      this.lastConnectedAt = new Date().toISOString();
      this.logger.info({ role, instanceId: this.instanceId }, "Redis connected");

      if (role === "subscriber" && this.hasSubscribedOnce && !this.closing) {
        this.logger.info({ instanceId: this.instanceId }, "Redis reconnected");
        void this.ensureSubscribed().then(() => {
          for (const cb of this.reconnectHandlers) {
            void Promise.resolve(cb()).catch((err: unknown) => {
              this.logger.warn(
                { err: err instanceof Error ? err.message : String(err), instanceId: this.instanceId },
                "Redis reconnect recovery handler failed",
              );
            });
          }
        });
      }
    });

    client.on("reconnecting", () => {
      setState("reconnecting");
    });

    client.on("end", () => {
      if (this.closing) {
        setState("disconnected");
        return;
      }
      setState("disconnected");
      this.logger.warn({ role, instanceId: this.instanceId }, "Redis disconnected");
    });

    client.on("error", (err) => {
      setState("error");
      this.logger.warn(
        {
          role,
          instanceId: this.instanceId,
          error: err instanceof Error ? err.message : String(err),
        },
        "Redis connection error",
      );
    });
  }

  private async ensureSubscribed(): Promise<void> {
    await this.subscriber.psubscribe(this.channelPattern);
    this.hasSubscribedOnce = true;
    this.logger.info(
      { pattern: this.channelPattern, instanceId: this.instanceId },
      "Redis subscription established",
    );
  }

  async start(): Promise<void> {
    await Promise.all([this.publisher.connect(), this.subscriber.connect()]);
    await this.ensureSubscribed();
  }

  async publish(input: PublishEventInput): Promise<void> {
    const envelope: RealtimeEnvelope = {
      eventId: randomUUID(),
      matchId: input.matchId,
      type: input.type,
      ...(input.seq !== undefined ? { seq: input.seq } : {}),
      sourceInstanceId: this.instanceId,
      timestamp: new Date().toISOString(),
      payload: input.payload,
    };

    const channel = getMatchChannel(this.appEnv, input.matchId);
    try {
      await this.publisher.publish(channel, JSON.stringify(envelope));
      this.logger.debug(
        {
          channel,
          type: envelope.type,
          matchId: envelope.matchId,
          seq: envelope.seq,
          eventId: envelope.eventId,
          instanceId: this.instanceId,
        },
        "Redis event published",
      );
    } catch (err) {
      this.logger.error(
        {
          channel,
          type: envelope.type,
          matchId: envelope.matchId,
          seq: envelope.seq,
          instanceId: this.instanceId,
          error: err instanceof Error ? err.message : String(err),
        },
        "Redis event publication failure",
      );
      throw err;
    }
  }

  private handleIncomingMessage(channel: string, rawMessage: string): void {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawMessage);
    } catch {
      this.logger.warn(
        { channel, instanceId: this.instanceId },
        "Invalid Redis message rejected (malformed JSON)",
      );
      return;
    }

    const validated = realtimeEnvelopeSchema.safeParse(parsedJson);
    if (!validated.success) {
      this.logger.warn(
        { channel, instanceId: this.instanceId },
        "Invalid Redis message rejected (schema mismatch)",
      );
      return;
    }

    const envelope = validated.data;
    // Suppress duplicate deliveries by eventId.
    if (this.seenEventIds.has(envelope.eventId)) return;
    this.seenEventIds.add(envelope.eventId);
    if (this.seenEventIds.size > MAX_SEEN_EVENT_IDS) {
      const oldest = this.seenEventIds.values().next().value;
      if (oldest) this.seenEventIds.delete(oldest);
    }

    this.logger.debug(
      {
        channel,
        type: envelope.type,
        matchId: envelope.matchId,
        seq: envelope.seq,
        eventId: envelope.eventId,
        sourceInstanceId: envelope.sourceInstanceId,
        instanceId: this.instanceId,
      },
      "Redis event received",
    );

    for (const handler of this.handlers) {
      handler(envelope);
    }
  }

  subscribe(handler: RealtimeEventHandler): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }

  onReconnect(handler: () => Promise<void> | void): () => void {
    this.reconnectHandlers.add(handler);
    return () => {
      this.reconnectHandlers.delete(handler);
    };
  }

  /**
   * Exposed for testing subscriber disconnect/reconnect recovery without stopping Redis.
   */
  getSubscriberForTesting(): Redis {
    return this.subscriber;
  }

  getStatus(): RealtimeStatus {
    return {
      mode: "redis",
      redisConfigured: true,
      connected: this.publisherStatus === "ready" && this.subscriberStatus === "ready",
      publisherStatus: this.publisherStatus,
      subscriberStatus: this.subscriberStatus,
      lastConnectedAt: this.lastConnectedAt,
      instanceId: this.instanceId,
    };
  }

  async close(): Promise<void> {
    this.closing = true;
    this.handlers.clear();
    this.reconnectHandlers.clear();
    await Promise.allSettled([this.subscriber.quit(), this.publisher.quit()]);
    this.publisherStatus = "disconnected";
    this.subscriberStatus = "disconnected";
  }
}
