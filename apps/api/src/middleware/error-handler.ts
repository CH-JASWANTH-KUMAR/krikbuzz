import type { ErrorRequestHandler, RequestHandler } from "express";
import type { AppLogger } from "../utils/logger.js";

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "Route not found",
    },
  });
};

export function createErrorHandler(logger: AppLogger): ErrorRequestHandler {
  return (err, _req, res, _next) => {
    logger.error({ err }, "Unhandled API error");
    res.status(500).json({
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred",
      },
    });
  };
}
