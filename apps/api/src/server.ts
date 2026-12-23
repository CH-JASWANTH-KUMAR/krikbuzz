import { createServer } from "node:http";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { GeminiAiProvider, UnavailableAiProvider } from "./modules/ai/provider.js";
import { DemoMatchSimulator } from "./modules/simulator/engine.js";
import { InMemoryRepository } from "./repositories/memory.js";
import { createLogger } from "./utils/logger.js";
import { MatchWebSocketHub } from "./websocket/hub.js";

const env = loadEnv();
const logger = createLogger(env.NODE_ENV);
const repo = new InMemoryRepository();

if (!env.DATABASE_URL) {
  logger.warn(
    "DATABASE_URL is not set — running with InMemoryRepository (non-persistent). Configure DATABASE_URL for PostgreSQL persistence.",
  );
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

function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down API server gracefully");
  refs.simulator?.stop();
  void refs.hub?.close().then(() => {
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
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
