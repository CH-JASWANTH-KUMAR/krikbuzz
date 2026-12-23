import { createServer } from "node:http";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createLogger } from "./utils/logger.js";
import { attachWebSocketServer } from "./websocket/index.js";

const env = loadEnv();
const logger = createLogger(env.NODE_ENV);
const app = createApp(env, logger);
const server = createServer(app);
const wss = attachWebSocketServer(server, logger);

server.listen(env.API_PORT, () => {
  logger.info({ port: env.API_PORT, env: env.NODE_ENV }, "@krikbuzz/api bootstrap server listening");
});

function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down API server gracefully");
  wss.close(() => {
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
