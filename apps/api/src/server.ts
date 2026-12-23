import { createServer } from "node:http";
import { createDatabaseClient } from "@krikbuzz/database";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { GeminiAiProvider, UnavailableAiProvider } from "./modules/ai/provider.js";
import { DemoMatchSimulator } from "./modules/simulator/engine.js";
import { InMemoryRepository } from "./repositories/memory.js";
import { DrizzleRepository } from "./repositories/postgres.js";
import type { KrikbuzzRepository } from "./repositories/types.js";
import { createLogger } from "./utils/logger.js";
import { MatchWebSocketHub } from "./websocket/hub.js";

const env = loadEnv();
const logger = createLogger(env.NODE_ENV);

async function bootstrap(): Promise<void> {
  let repo: KrikbuzzRepository;

  if (env.DATABASE_URL) {
    const client = createDatabaseClient(env.DATABASE_URL);
    repo = new DrizzleRepository(client);
    // Fail fast if PostgreSQL is unreachable — NEVER silently fall back to memory.
    await repo.ensureDemoMatch();
    logger.info("Connected to PostgreSQL via DrizzleRepository");
  } else if (env.NODE_ENV !== "production" && env.USE_IN_MEMORY_REPO) {
    repo = new InMemoryRepository();
    await repo.ensureDemoMatch();
    logger.warn(
      "Running with explicit USE_IN_MEMORY_REPO=true (non-persistent development mode).",
    );
  } else {
    logger.fatal(
      "DATABASE_URL is required. Set DATABASE_URL for PostgreSQL persistence (or USE_IN_MEMORY_REPO=true in non-production).",
    );
    process.exit(1);
  }

  const ai = env.GEMINI_API_KEY
    ? new GeminiAiProvider(env.GEMINI_API_KEY)
    : new UnavailableAiProvider(env.ALLOW_DEV_MODERATION_FALLBACK);

  if (!env.GEMINI_API_KEY) {
    logger.warn(
      { allowDevModerationFallback: env.ALLOW_DEV_MODERATION_FALLBACK },
      "GEMINI_API_KEY is not set — Gemini AI disabled.",
    );
  }

  const refs: { hub?: MatchWebSocketHub; simulator?: DemoMatchSimulator } = {};

  const app = createApp(env, logger, {
    repo,
    ai,
    get hub() {
      return refs.hub;
    },
    onSimulate: async (matchId, count) => {
      if (!refs.simulator) return [];
      const seqs: number[] = [];
      for (let i = 0; i < count; i += 1) {
        const ball = await refs.simulator.emitSingleDelivery(matchId);
        seqs.push(ball.seq);
      }
      return seqs;
    },
  });

  const server = createServer(app);
  refs.hub = new MatchWebSocketHub(server, repo, logger);
  refs.simulator = new DemoMatchSimulator(repo, refs.hub, ai, logger, env.SIMULATOR_INTERVAL_MS);

  if (env.SIMULATOR_ENABLED) {
    refs.simulator.start("demo");
  }

  server.listen(env.API_PORT, () => {
    logger.info(
      { port: env.API_PORT, env: env.NODE_ENV, simulatorEnabled: env.SIMULATOR_ENABLED },
      "@krikbuzz/api server listening",
    );
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, "Shutting down API server gracefully");
    refs.simulator?.stop();
    void refs.hub
      ?.close()
      .then(() => repo.close?.())
      .then(() => {
        server.close((err) => {
          if (err) {
            logger.error({ err }, "Error while closing HTTP server");
            process.exit(1);
          }
          process.exit(0);
        });
      });

    setTimeout(() => {
      logger.error("Forced shutdown after timeout");
      process.exit(1);
    }, 10_000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

bootstrap().catch((err: unknown) => {
  logger.fatal({ err }, "Failed to start @krikbuzz/api server");
  process.exit(1);
});
