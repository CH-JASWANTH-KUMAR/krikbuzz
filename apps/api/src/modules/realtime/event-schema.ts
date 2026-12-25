import { z } from "zod";
import { WS_EVENTS } from "@krikbuzz/shared";

/**
 * Distributed realtime event types carried over Redis Pub/Sub.
 * Connection-specific errors (`WS_EVENTS.ERROR`) are intentionally excluded.
 */
export const DISTRIBUTED_EVENT_TYPES = [
  WS_EVENTS.BALL,
  WS_EVENTS.COMMENTARY,
  WS_EVENTS.CHAT,
  "chat.reaction",
  WS_EVENTS.PREDICTION_LOCK,
  WS_EVENTS.LEADERBOARD,
  "match.state",
  "match.snapshot",
] as const;

export type DistributedEventType = (typeof DISTRIBUTED_EVENT_TYPES)[number];

export const realtimeEnvelopeSchema = z.object({
  eventId: z.string().min(1),
  matchId: z.string().min(1),
  type: z.enum(DISTRIBUTED_EVENT_TYPES),
  seq: z.number().int().positive().optional(),
  sourceInstanceId: z.string().min(1),
  timestamp: z.string().datetime(),
  payload: z.record(z.unknown()),
});

export type RealtimeEnvelope = z.infer<typeof realtimeEnvelopeSchema>;

export function sanitizeChannelEnv(appEnv: string): string {
  return appEnv.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_") || "development";
}

export function getMatchChannel(appEnv: string, matchId: string): string {
  return `krikbuzz:${sanitizeChannelEnv(appEnv)}:match:${matchId}:events`;
}

export function getMatchChannelPattern(appEnv: string): string {
  return `krikbuzz:${sanitizeChannelEnv(appEnv)}:match:*:events`;
}
