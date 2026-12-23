import cors from "cors";
import express, { type Express } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { healthResponseSchema } from "@krikbuzz/shared";
import type { Env } from "./config/env.js";
import { createErrorHandler, notFoundHandler } from "./middleware/error-handler.js";
import type { AppLogger } from "./utils/logger.js";

export function createApp(env: Env, logger: AppLogger): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
      credentials: true,
    }),
  );
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 120,
      standardHeaders: "draft-8",
      legacyHeaders: false,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(pinoHttp({ logger }));

  app.get("/api/health", (_req, res) => {
    const payload = healthResponseSchema.parse({
      status: "ok",
    });
    res.json(payload);
  });

  // Feature modules (auth, matches, simulator, predictions, leaderboard, chat, ai)
  // will be mounted here during implementation.

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
