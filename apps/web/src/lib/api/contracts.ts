import type { PredictionBucket } from "@krikbuzz/shared";

/**
 * Integration-ready API contract adapters aligned strictly with docs/architecture/API-CONTRACT.md.
 * During Phase 4 (Frontend Preview), UI components read from sample fixtures and clearly label
 * local preview interactions instead of claiming backend persistence.
 */

export const API_ENDPOINTS = {
  health: "/api/health",
  signup: "/api/auth/signup",
  login: "/api/auth/login",
  matches: "/api/matches",
  matchBalls: (matchId: string, since = 0) =>
    `/api/matches/${encodeURIComponent(matchId)}/balls?since=${encodeURIComponent(String(since))}`,
  predictions: (matchId: string) => `/api/matches/${encodeURIComponent(matchId)}/predictions`,
  myPredictions: (matchId: string) => `/api/matches/${encodeURIComponent(matchId)}/predictions/me`,
  leaderboard: (matchId: string) => `/api/matches/${encodeURIComponent(matchId)}/leaderboard`,
  chat: (matchId: string) => `/api/matches/${encodeURIComponent(matchId)}/chat`,
  ask: (matchId: string) => `/api/matches/${encodeURIComponent(matchId)}/ask`,
  simulate: (matchId: string) => `/api/matches/${encodeURIComponent(matchId)}/simulate`,
  wsUrl: (matchId: string, since = 0) =>
    `/ws?matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(String(since))}`,
} as const;

export interface SignupRequest {
  email: string;
  password: string;
  name: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: "fan" | "admin";
  };
}

export interface SubmitPredictionRequest {
  innings: 1 | 2;
  over: number;
  bucket: PredictionBucket;
}

export interface SendChatRequest {
  text: string;
}

export interface AskMatchRequest {
  question: string;
}

export interface AskMatchResponse {
  answer: string;
}
