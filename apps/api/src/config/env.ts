import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

// Load monorepo root .env regardless of whether cwd is repo root or apps/api.
const currentDir = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(currentDir, "../../../../.env") });
dotenv.config(); // Allow apps/api/.env to override locally when present.

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  WEB_URL: z.string().url().default("http://localhost:3000"),
  API_PORT: z.coerce.number().int().positive().default(4000),
  API_URL: z.string().url().default("http://localhost:4000"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  DATABASE_URL: z.string().optional(),
  // Explicit opt-in flag for development/test in-memory mode when DATABASE_URL is absent.
  USE_IN_MEMORY_REPO: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  JWT_SECRET: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),
  GEMINI_DAILY_LIMIT: z.coerce.number().int().positive().default(500),
  GEMINI_INTERACTIVE_RESERVE: z.coerce.number().int().min(0).default(150),
  GEMINI_COMMENTARY_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  GEMINI_COMMENTARY_BATCH_SIZE: z.coerce.number().int().min(1).max(12).default(6),
  REDIS_URL: z.string().optional(),
  REDIS_REQUIRED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  APP_ENV: z.string().optional(),
  SIMULATOR_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  SIMULATOR_INTERVAL_MS: z.coerce.number().int().min(500).max(30_000).default(3000),
  ALLOW_DEV_MODERATION_FALLBACK: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  // External cricket data provider (CricketData.org / CricAPI v1) — server-side ONLY
  CRICKET_API_PROVIDER: z.enum(["cricketdata"]).default("cricketdata"),
  CRICKET_API_BASE_URL: z.string().url().default("https://api.cricapi.com/v1"),
  CRICKET_API_KEY: z.string().optional(),
  CRICKET_API_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),
  CRICKET_API_DAILY_HARD_LIMIT: z.coerce.number().int().positive().default(100),
  CRICKET_API_RESERVE_HITS: z.coerce.number().int().min(0).default(20),
  CRICKET_API_POLLING_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  CRICKET_API_LIVE_REFRESH_MS: z.coerce.number().int().min(60_000).default(900_000),
  CRICKET_API_UPCOMING_REFRESH_MS: z.coerce.number().int().min(300_000).default(21_600_000),
  CRICKET_API_RECENT_REFRESH_MS: z.coerce.number().int().min(300_000).default(21_600_000),
  // Optional Web Push VAPID configuration (VAPID_PRIVATE_KEY is strictly server-side).
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const normalized: NodeJS.ProcessEnv = {
    ...source,
    // Support PORT fallback if API_PORT is not explicitly provided.
    API_PORT: source.API_PORT ?? source.PORT,
  };
  const parsed = envSchema.safeParse(normalized);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return parsed.data;
}
