import type { Server } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import { WS_EVENTS, type WsEnvelope } from "@krikbuzz/shared";
import type { AppLogger } from "../utils/logger.js";

/**
 * WebSocket bootstrap placeholder.
 * Room subscriptions, heartbeat, auth checks, and Redis cross-instance fan-out
 * will be implemented after bootstrap (see docs/architecture/WEBSOCKET-PROTOCOL.md).
 */
export function attachWebSocketServer(server: Server, logger: AppLogger) {
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (socket: WebSocket) => {
    logger.debug("WebSocket client connected (bootstrap placeholder)");
    const welcome: WsEnvelope<typeof WS_EVENTS.CONNECTED, { mode: string }> = {
      type: WS_EVENTS.CONNECTED,
      timestamp: new Date().toISOString(),
      payload: { mode: "bootstrap" },
    };
    socket.send(JSON.stringify(welcome));

    socket.on("error", (err) => {
      logger.warn({ err }, "WebSocket client error");
    });
  });

  return wss;
}
