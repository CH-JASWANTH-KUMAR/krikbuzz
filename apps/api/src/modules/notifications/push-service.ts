import { z } from "zod";
import type { AppLogger } from "../../utils/logger.js";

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
  userId: string;
  createdAt: string;
}

export interface WicketNotificationPayload {
  title: string;
  body: string;
  matchId: string;
  seq: number;
  url: string;
}

export interface PushSender {
  send(
    subscription: StoredPushSubscription,
    payload: WicketNotificationPayload,
  ): Promise<{ ok: boolean; statusCode?: number }>;
}

export class UnconfiguredPushSender implements PushSender {
  send(): Promise<{ ok: boolean; statusCode?: number }> {
    return Promise.resolve({ ok: false, statusCode: 503 });
  }
}

/**
 * Deduplicated, non-blocking Web Push wicket notification coordinator.
 * Ensures:
 * - Subscriptions are scoped per authenticated user & match.
 * - Expired endpoints (HTTP 404/410) are pruned automatically.
 * - Each (matchId, seq) wicket triggers at most one fan-out per process.
 * - Never exposes VAPID private keys to clients.
 */
export class WicketPushService {
  private readonly subscriptions = new Map<string, StoredPushSubscription>();
  private readonly dispatchedWickets = new Set<string>();

  private readonly sender: PushSender;

  constructor(
    private readonly logger: AppLogger,
    private readonly options: {
      vapidPublicKey?: string;
      vapidPrivateKey?: string;
      sender?: PushSender;
    } = {},
  ) {
    this.sender = options.sender ?? new UnconfiguredPushSender();
  }

  isConfigured(): boolean {
    if (this.options.sender) return true;
    return Boolean(this.options.vapidPublicKey?.trim() && this.options.vapidPrivateKey?.trim());
  }

  getPublicStatus(userId?: string, matchId?: string): {
    configured: boolean;
    vapidPublicKey: string | null;
    subscribed: boolean;
  } {
    const subscribed = userId
      ? [...this.subscriptions.values()].some(
          (s) => s.userId === userId && (!matchId || s.matchId === matchId),
        )
      : false;
    return {
      configured: this.isConfigured(),
      vapidPublicKey: this.options.vapidPublicKey?.trim() || null,
      subscribed,
    };
  }

  subscribe(userId: string, input: PushSubscriptionInput): StoredPushSubscription {
    const key = `${userId}:${input.matchId}:${input.endpoint}`;
    const stored: StoredPushSubscription = {
      ...input,
      userId,
      createdAt: new Date().toISOString(),
    };
    this.subscriptions.set(key, stored);
    return stored;
  }

  unsubscribe(userId: string, endpoint?: string, matchId?: string): number {
    let removed = 0;
    for (const [key, sub] of this.subscriptions.entries()) {
      if (sub.userId !== userId) continue;
      if (endpoint && sub.endpoint !== endpoint) continue;
      if (matchId && sub.matchId !== matchId) continue;
      this.subscriptions.delete(key);
      removed += 1;
    }
    return removed;
  }

  async notifyWicket(event: {
    matchId: string;
    seq: number;
    batterName: string;
    bowlerName: string;
    inningsNumber: number;
    overNumber: number;
    legalBallInOver: number;
  }): Promise<{ sent: number; pruned: number; skippedDuplicate: boolean }> {
    const dedupeKey = `${event.matchId}:${event.seq}`;
    if (this.dispatchedWickets.has(dedupeKey)) {
      return { sent: 0, pruned: 0, skippedDuplicate: true };
    }
    this.dispatchedWickets.add(dedupeKey);
    if (this.dispatchedWickets.size > 5000) {
      const first = this.dispatchedWickets.values().next().value;
      if (first) this.dispatchedWickets.delete(first);
    }

    const targets = [...this.subscriptions.entries()].filter(
      ([, sub]) => sub.matchId === event.matchId,
    );
    if (targets.length === 0) return { sent: 0, pruned: 0, skippedDuplicate: false };

    const payload: WicketNotificationPayload = {
      title: `Wicket! ${event.batterName} out`,
      body: `Bowled by ${event.bowlerName} (${event.overNumber - 1}.${event.legalBallInOver} ov, Inn ${event.inningsNumber})`,
      matchId: event.matchId,
      seq: event.seq,
      url: `/matches/${encodeURIComponent(event.matchId)}`,
    };

    let sent = 0;
    let pruned = 0;

    await Promise.allSettled(
      targets.map(async ([key, sub]) => {
        const res = await this.sender.send(sub, payload);
        if (res.ok) {
          sent += 1;
          return;
        }
        if (res.statusCode === 404 || res.statusCode === 410) {
          this.subscriptions.delete(key);
          pruned += 1;
        } else {
          this.logger.warn(
            { matchId: event.matchId, seq: event.seq, statusCode: res.statusCode },
            "Web Push delivery failed",
          );
        }
      }),
    );

    return { sent, pruned, skippedDuplicate: false };
  }
}
