import { randomUUID } from "node:crypto";
import type { DatabaseClient } from "@krikbuzz/database";
import * as webPush from "web-push";
import { z } from "zod";
import type { AppLogger } from "../../utils/logger.js";

const MAX_PUSH_RETRIES = 2;
const BASE_RETRY_DELAY_MS = 100;

export const pushSubscriptionSchema = z.object({
  matchId: z.string().min(1).max(128).default("demo"),
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(10).max(512),
    auth: z.string().min(8).max(256),
  }),
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

export interface StoredPushSubscription extends PushSubscriptionInput {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface WicketNotificationPayload {
  title: string;
  body: string;
  matchId: string;
  seq: number;
  inningsNumber: number;
  overNumber: number;
  legalBallInOver: number;
  batterName: string;
  bowlerName: string;
  url: string;
}

export interface PushSenderResult {
  ok: boolean;
  statusCode?: number;
  transient?: boolean;
}

export interface PushSender {
  send(
    subscription: StoredPushSubscription,
    payload: WicketNotificationPayload,
  ): Promise<PushSenderResult>;
}

export class UnconfiguredPushSender implements PushSender {
  send(): Promise<PushSenderResult> {
    return Promise.resolve({ ok: false, statusCode: 503, transient: false });
  }
}

/**
 * Production Web Push sender backed by `web-push` with VAPID authentication.
 * Never logs encryption keys, VAPID private key, or full subscription endpoints.
 */
export class WebPushSender implements PushSender {
  constructor(
    private readonly config: {
      vapidPublicKey: string;
      vapidPrivateKey: string;
      vapidSubject: string;
    },
  ) {
    webPush.setVapidDetails(
      config.vapidSubject,
      config.vapidPublicKey,
      config.vapidPrivateKey,
    );
  }

  async send(
    subscription: StoredPushSubscription,
    payload: WicketNotificationPayload,
  ): Promise<PushSenderResult> {
    try {
      const response = await webPush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: {
            p256dh: subscription.keys.p256dh,
            auth: subscription.keys.auth,
          },
        },
        JSON.stringify(payload),
        { TTL: 60 },
      );
      const statusCode = response.statusCode;
      return { ok: statusCode >= 200 && statusCode < 300, statusCode };
    } catch (err) {
      const statusCode =
        typeof (err as { statusCode?: unknown })?.statusCode === "number"
          ? (err as { statusCode: number }).statusCode
          : undefined;
      const expired = statusCode === 404 || statusCode === 410;
      const transient = !expired && (statusCode === undefined || statusCode >= 500 || statusCode === 429);
      return { ok: false, statusCode, transient };
    }
  }
}

export interface PushSubscriptionStore {
  upsert(userId: string, input: PushSubscriptionInput): Promise<StoredPushSubscription>;
  remove(userId: string, endpoint?: string, matchId?: string): Promise<number>;
  deleteById(id: string): Promise<void>;
  hasSubscription(userId: string, matchId?: string): Promise<boolean>;
  listByMatch(matchId: string): Promise<StoredPushSubscription[]>;
  claimDelivery(subscriptionId: string, matchId: string, seq: number): Promise<boolean>;
  recordDeliveryOutcome(
    subscriptionId: string,
    matchId: string,
    seq: number,
    status: "sent" | "failed" | "expired",
    attempts: number,
    statusCode?: number,
  ): Promise<void>;
}

export class InMemoryPushSubscriptionStore implements PushSubscriptionStore {
  private readonly subscriptions = new Map<string, StoredPushSubscription>();
  private readonly deliveries = new Map<
    string,
    { status: "pending" | "sent" | "failed" | "expired"; attempts: number; statusCode?: number }
  >();

  private subKey(matchId: string, endpoint: string): string {
    return `${matchId}::${endpoint}`;
  }

  private delKey(subscriptionId: string, matchId: string, seq: number): string {
    return `${subscriptionId}::${matchId}::${seq}`;
  }

  upsert(userId: string, input: PushSubscriptionInput): Promise<StoredPushSubscription> {
    const key = this.subKey(input.matchId, input.endpoint);
    const existing = this.subscriptions.get(key);
    const now = new Date().toISOString();
    const stored: StoredPushSubscription = {
      ...input,
      id: existing?.id ?? randomUUID(),
      userId,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.subscriptions.set(key, stored);
    return Promise.resolve(stored);
  }

  remove(userId: string, endpoint?: string, matchId?: string): Promise<number> {
    let removed = 0;
    for (const [key, sub] of this.subscriptions.entries()) {
      if (sub.userId !== userId) continue;
      if (endpoint && sub.endpoint !== endpoint) continue;
      if (matchId && sub.matchId !== matchId) continue;
      this.subscriptions.delete(key);
      removed += 1;
    }
    return Promise.resolve(removed);
  }

  deleteById(id: string): Promise<void> {
    for (const [key, sub] of this.subscriptions.entries()) {
      if (sub.id === id) {
        this.subscriptions.delete(key);
        break;
      }
    }
    return Promise.resolve();
  }

  hasSubscription(userId: string, matchId?: string): Promise<boolean> {
    const found = [...this.subscriptions.values()].some(
      (s) => s.userId === userId && (!matchId || s.matchId === matchId),
    );
    return Promise.resolve(found);
  }

  listByMatch(matchId: string): Promise<StoredPushSubscription[]> {
    return Promise.resolve(
      [...this.subscriptions.values()].filter((s) => s.matchId === matchId),
    );
  }

  claimDelivery(subscriptionId: string, matchId: string, seq: number): Promise<boolean> {
    const key = this.delKey(subscriptionId, matchId, seq);
    if (this.deliveries.has(key)) return Promise.resolve(false);
    this.deliveries.set(key, { status: "pending", attempts: 0 });
    return Promise.resolve(true);
  }

  recordDeliveryOutcome(
    subscriptionId: string,
    matchId: string,
    seq: number,
    status: "sent" | "failed" | "expired",
    attempts: number,
    statusCode?: number,
  ): Promise<void> {
    const key = this.delKey(subscriptionId, matchId, seq);
    this.deliveries.set(key, { status, attempts, statusCode });
    return Promise.resolve();
  }
}

interface PushSubRow {
  id: string;
  user_id: string;
  match_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at: Date;
  updated_at: Date;
}

function mapPushRow(row: PushSubRow): StoredPushSubscription {
  return {
    id: row.id,
    userId: row.user_id,
    matchId: row.match_id,
    endpoint: row.endpoint,
    keys: {
      p256dh: row.p256dh,
      auth: row.auth,
    },
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export class PostgresPushSubscriptionStore implements PushSubscriptionStore {
  constructor(private readonly pool: DatabaseClient["pool"]) {}

  async upsert(userId: string, input: PushSubscriptionInput): Promise<StoredPushSubscription> {
    const res = await this.pool.query<PushSubRow>(
      `INSERT INTO push_subscriptions (user_id, match_id, endpoint, p256dh, auth, updated_at)
       VALUES ($1, $2, $3, $4, $5, now())
       ON CONFLICT (match_id, endpoint)
       DO UPDATE SET
         user_id = EXCLUDED.user_id,
         p256dh = EXCLUDED.p256dh,
         auth = EXCLUDED.auth,
         updated_at = now()
       RETURNING id, user_id, match_id, endpoint, p256dh, auth, created_at, updated_at`,
      [userId, input.matchId, input.endpoint, input.keys.p256dh, input.keys.auth],
    );
    return mapPushRow(res.rows[0]!);
  }

  async remove(userId: string, endpoint?: string, matchId?: string): Promise<number> {
    const clauses = ["user_id = $1"];
    const params: unknown[] = [userId];
    if (endpoint) {
      params.push(endpoint);
      clauses.push(`endpoint = $${params.length}`);
    }
    if (matchId) {
      params.push(matchId);
      clauses.push(`match_id = $${params.length}`);
    }
    const res = await this.pool.query(
      `DELETE FROM push_subscriptions WHERE ${clauses.join(" AND ")}`,
      params,
    );
    return Number(res.rowCount ?? 0);
  }

  async deleteById(id: string): Promise<void> {
    await this.pool.query("DELETE FROM push_subscriptions WHERE id = $1", [id]);
  }

  async hasSubscription(userId: string, matchId?: string): Promise<boolean> {
    const res = matchId
      ? await this.pool.query(
          "SELECT 1 FROM push_subscriptions WHERE user_id = $1 AND match_id = $2 LIMIT 1",
          [userId, matchId],
        )
      : await this.pool.query(
          "SELECT 1 FROM push_subscriptions WHERE user_id = $1 LIMIT 1",
          [userId],
        );
    return (res.rowCount ?? 0) > 0;
  }

  async listByMatch(matchId: string): Promise<StoredPushSubscription[]> {
    const res = await this.pool.query<PushSubRow>(
      `SELECT id, user_id, match_id, endpoint, p256dh, auth, created_at, updated_at
       FROM push_subscriptions
       WHERE match_id = $1`,
      [matchId],
    );
    return res.rows.map(mapPushRow);
  }

  async claimDelivery(subscriptionId: string, matchId: string, seq: number): Promise<boolean> {
    const res = await this.pool.query(
      `INSERT INTO push_notification_deliveries (subscription_id, match_id, seq, status, attempts)
       VALUES ($1, $2, $3, 'pending', 0)
       ON CONFLICT (subscription_id, match_id, seq) DO NOTHING
       RETURNING id`,
      [subscriptionId, matchId, seq],
    );
    return (res.rowCount ?? 0) > 0;
  }

  async recordDeliveryOutcome(
    subscriptionId: string,
    matchId: string,
    seq: number,
    status: "sent" | "failed" | "expired",
    attempts: number,
    statusCode?: number,
  ): Promise<void> {
    await this.pool.query(
      `UPDATE push_notification_deliveries
       SET status = $4, attempts = $5, last_status_code = $6, updated_at = now()
       WHERE subscription_id = $1 AND match_id = $2 AND seq = $3`,
      [subscriptionId, matchId, seq, status, attempts, statusCode ?? null],
    );
  }
}

export interface WicketEventInput {
  matchId: string;
  seq: number;
  batterName: string;
  bowlerName: string;
  inningsNumber: number;
  overNumber: number;
  legalBallInOver: number;
}

/**
 * Durable, deduplicated, non-blocking Web Push wicket notification coordinator.
 * - Subscriptions and delivery claims are backed by PostgreSQL (or InMemory store in tests).
 * - Multiple API instances cannot claim duplicate delivery jobs for the same (subscription, match, seq).
 * - Expired endpoints (HTTP 404/410) are pruned automatically.
 * - Transient failures use bounded exponential backoff retries without logging secrets.
 */
export class WicketPushService {
  private readonly store: PushSubscriptionStore;
  private readonly sender: PushSender;
  private readonly configured: boolean;
  private readonly retryDelayMs: number;

  constructor(
    private readonly logger: AppLogger,
    private readonly options: {
      vapidPublicKey?: string;
      vapidPrivateKey?: string;
      vapidSubject?: string;
      store?: PushSubscriptionStore;
      sender?: PushSender;
      retryDelayMs?: number;
    } = {},
  ) {
    this.store = options.store ?? new InMemoryPushSubscriptionStore();
    this.retryDelayMs = options.retryDelayMs ?? BASE_RETRY_DELAY_MS;

    const hasVapid = Boolean(
      options.vapidPublicKey?.trim() &&
        options.vapidPrivateKey?.trim() &&
        options.vapidSubject?.trim(),
    );

    if (options.sender) {
      this.sender = options.sender;
      this.configured = true;
    } else if (hasVapid) {
      this.sender = new WebPushSender({
        vapidPublicKey: options.vapidPublicKey!.trim(),
        vapidPrivateKey: options.vapidPrivateKey!.trim(),
        vapidSubject: options.vapidSubject!.trim(),
      });
      this.configured = true;
    } else {
      this.sender = new UnconfiguredPushSender();
      this.configured = false;
    }
  }

  isConfigured(): boolean {
    return this.configured;
  }

  async getPublicStatus(
    userId?: string,
    matchId?: string,
  ): Promise<{
    configured: boolean;
    vapidPublicKey: string | null;
    subscribed: boolean;
  }> {
    const subscribed = userId ? await this.store.hasSubscription(userId, matchId) : false;
    return {
      configured: this.isConfigured(),
      vapidPublicKey: this.options.vapidPublicKey?.trim() || null,
      subscribed,
    };
  }

  subscribe(userId: string, input: PushSubscriptionInput): Promise<StoredPushSubscription> {
    return this.store.upsert(userId, input);
  }

  unsubscribe(userId: string, endpoint?: string, matchId?: string): Promise<number> {
    return this.store.remove(userId, endpoint, matchId);
  }

  async notifyWicket(
    event: WicketEventInput,
  ): Promise<{ sent: number; pruned: number; failed: number; skippedDuplicate: number }> {
    if (!this.isConfigured()) {
      this.logger.debug(
        { matchId: event.matchId, seq: event.seq },
        "Skipping Web Push delivery — VAPID sender not configured",
      );
      return { sent: 0, pruned: 0, failed: 0, skippedDuplicate: 0 };
    }

    const targets = await this.store.listByMatch(event.matchId);
    if (targets.length === 0) {
      return { sent: 0, pruned: 0, failed: 0, skippedDuplicate: 0 };
    }

    const payload: WicketNotificationPayload = {
      title: `Wicket! ${event.batterName} out`,
      body: `${event.bowlerName} strikes (${Math.max(0, event.overNumber - 1)}.${event.legalBallInOver} ov, Inn ${event.inningsNumber})`,
      matchId: event.matchId,
      seq: event.seq,
      inningsNumber: event.inningsNumber,
      overNumber: event.overNumber,
      legalBallInOver: event.legalBallInOver,
      batterName: event.batterName,
      bowlerName: event.bowlerName,
      url: `/matches/${encodeURIComponent(event.matchId)}`,
    };

    let sent = 0;
    let pruned = 0;
    let failed = 0;
    let skippedDuplicate = 0;

    await Promise.allSettled(
      targets.map(async (sub) => {
        const claimed = await this.store.claimDelivery(sub.id, event.matchId, event.seq);
        if (!claimed) {
          skippedDuplicate += 1;
          return;
        }

        let lastStatusCode: number | undefined;
        let attempts = 0;

        for (let attempt = 0; attempt <= MAX_PUSH_RETRIES; attempt += 1) {
          attempts += 1;
          const res = await this.sender.send(sub, payload);
          lastStatusCode = res.statusCode;

          if (res.ok) {
            await this.store.recordDeliveryOutcome(
              sub.id,
              event.matchId,
              event.seq,
              "sent",
              attempts,
              lastStatusCode,
            );
            sent += 1;
            return;
          }

          if (res.statusCode === 404 || res.statusCode === 410) {
            await this.store.recordDeliveryOutcome(
              sub.id,
              event.matchId,
              event.seq,
              "expired",
              attempts,
              lastStatusCode,
            );
            await this.store.deleteById(sub.id);
            pruned += 1;
            return;
          }

          const shouldRetry = Boolean(res.transient) && attempt < MAX_PUSH_RETRIES;
          if (!shouldRetry) break;

          if (this.retryDelayMs > 0) {
            await new Promise((resolve) =>
              setTimeout(resolve, this.retryDelayMs * 2 ** attempt),
            );
          }
        }

        await this.store.recordDeliveryOutcome(
          sub.id,
          event.matchId,
          event.seq,
          "failed",
          attempts,
          lastStatusCode,
        );
        failed += 1;
        this.logger.warn(
          {
            matchId: event.matchId,
            seq: event.seq,
            statusCode: lastStatusCode,
            attempts,
          },
          "Web Push delivery failed after bounded retries",
        );
      }),
    );

    return { sent, pruned, failed, skippedDuplicate };
  }
}
