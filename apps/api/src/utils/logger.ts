import pino from "pino";

export function createLogger(nodeEnv: string) {
  return pino({
    level: nodeEnv === "test" ? "silent" : nodeEnv === "production" ? "info" : "debug",
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "req.body.text",
        "req.body.password",
        "*.password",
        "*.token",
        "*.apiKey",
        "*.params",
        "err.params",
        "err.cause.params",
      ],
      censor: "[REDACTED]",
    },
  });
}

export type AppLogger = ReturnType<typeof createLogger>;
