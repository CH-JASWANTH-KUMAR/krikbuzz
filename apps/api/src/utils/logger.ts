import pino from "pino";

export function createLogger(nodeEnv: string) {
  return pino({
    level: nodeEnv === "test" ? "silent" : nodeEnv === "production" ? "info" : "debug",
    redact: {
      paths: ["req.headers.authorization", "req.headers.cookie", "*.password", "*.token"],
      censor: "[REDACTED]",
    },
  });
}

export type AppLogger = ReturnType<typeof createLogger>;
