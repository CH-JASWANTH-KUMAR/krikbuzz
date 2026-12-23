import { z } from "zod";

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const userRoleSchema = z.enum(["fan", "admin"]);

export const matchStatusSchema = z.enum(["upcoming", "live", "innings_break", "completed"]);

export const predictionBucketSchema = z.enum(["0-5", "6-10", "11+"]);

export const sequenceNumberSchema = z.number().int().nonnegative();

export const ballEventTypeSchema = z.enum([
  "dot",
  "single",
  "double",
  "triple",
  "four",
  "six",
  "wicket",
  "wide",
  "no_ball",
  "bye",
  "leg_bye",
]);

/** Minimum required WebSocket ball frame per Round 2 contract (`{ type: "ball", seq }`). */
export const wsBallEventSchema = z
  .object({
    type: z.literal("ball"),
    seq: sequenceNumberSchema,
  })
  .passthrough();

export const wsEnvelopeSchema = z.object({
  type: z.string().min(1),
  timestamp: z.string().datetime(),
  matchId: z.string().min(1).optional(),
  seq: sequenceNumberSchema.optional(),
  payload: z.unknown(),
});
