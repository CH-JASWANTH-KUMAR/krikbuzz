import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createErrorHandler } from "./middleware/error-handler.js";
import { createLogger } from "./utils/logger.js";

function buildTestApp() {
  const env = loadEnv({ NODE_ENV: "test" });
  const logger = createLogger("test");
  return { app: createApp(env, logger), logger };
}

describe("@krikbuzz/api health & error handling", () => {
  it("returns HTTP 200 and exact { status: 'ok' } on GET /api/health", async () => {
    const { app } = buildTestApp();
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("returns 404 on legacy /health path", async () => {
    const { app } = buildTestApp();
    const response = await request(app).get("/health");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Route not found",
      },
    });
  });

  it("returns 404 JSON envelope on unknown /api paths", async () => {
    const { app } = buildTestApp();
    const response = await request(app).get("/api/does-not-exist");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Route not found",
      },
    });
  });

  it("handles unexpected errors with HTTP 500 without leaking internals", async () => {
    const { logger } = buildTestApp();
    const app = express();
    app.get("/api/boom", () => {
      throw new Error("Sensitive internal detail");
    });
    app.use(createErrorHandler(logger));

    const response = await request(app).get("/api/boom");
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred",
      },
    });
    expect(JSON.stringify(response.body)).not.toContain("Sensitive internal detail");
  });
});
