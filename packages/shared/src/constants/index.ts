export const API_PREFIX = "/api";

export const PREDICTION_BUCKETS = ["0-5", "6-10", "11+"] as const;

export const PREDICTION_POINTS = {
  EXACT: 10,
  ADJACENT: 3,
  MISS: 0,
} as const;

export const WS_EVENTS = {
  // Official Round 2 core ball event name
  BALL: "ball",
  // Additional planned/bootstrap event names
  CONNECTED: "connected",
  CHAT: "chat",
  COMMENTARY: "commentary",
  PREDICTION_LOCK: "prediction.lock",
  PREDICTION_RESOLVED: "prediction.resolved",
  LEADERBOARD: "leaderboard",
  ERROR: "error",
  // Kept for backwards compatibility with earlier bootstrap constants
  MATCH_SNAPSHOT: "match.snapshot",
  BALL_EVENT: "ball.event",
  SCORE_UPDATE: "score.update",
  OVER_COMPLETE: "over.complete",
  MATCH_STATUS: "match.status",
  PREDICTION_OPEN: "prediction.open",
  LEADERBOARD_UPDATE: "leaderboard.update",
  CHAT_MESSAGE: "chat.message",
  SUBSCRIBE_MATCH: "subscribe.match",
  UNSUBSCRIBE_MATCH: "unsubscribe.match",
  PING: "ping",
} as const;
