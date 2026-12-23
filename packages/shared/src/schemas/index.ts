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

export const extraTypeSchema = z.enum(["none", "wide", "no_ball", "bye", "leg_bye"]);

// --- Auth ---
export const signupRequestSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  name: z.string().trim().min(2).max(80),
});
export type SignupRequest = z.infer<typeof signupRequestSchema>;

export const loginRequestSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const authUserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string(),
  role: userRoleSchema,
});
export type AuthUser = z.infer<typeof authUserSchema>;

export const authResponseSchema = z.object({
  token: z.string().min(1),
  user: authUserSchema,
});
export type AuthResponse = z.infer<typeof authResponseSchema>;

// --- Queries & Feature Requests ---
export const sinceQuerySchema = z.object({
  since: z.coerce.number().int().nonnegative().default(0),
});

export const createPredictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(50),
  bucket: predictionBucketSchema,
});
export type CreatePredictionRequest = z.infer<typeof createPredictionSchema>;

export const createChatSchema = z.object({
  text: z.string().trim().min(1).max(500),
});
export type CreateChatRequest = z.infer<typeof createChatSchema>;

export const askMatchSchema = z.object({
  question: z.string().trim().min(2).max(300),
});
export type AskMatchRequest = z.infer<typeof askMatchSchema>;

export const simulateRequestSchema = z
  .object({
    count: z.number().int().min(1).max(12).default(1),
  })
  .optional();

// --- WebSocket ---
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
