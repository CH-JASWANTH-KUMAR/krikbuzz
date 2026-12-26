import {
  API_ENDPOINTS,
  type AskMatchRequest,
  type AskMatchResponse,
  type AuthResponse,
  type LoginRequest,
  type SendChatRequest,
  type SignupRequest,
  type SubmitPredictionRequest,
} from "./contracts";
import type {
  ApiBallRecord,
  ApiChatRecord,
  ApiLeaderboardRow,
  ApiMatchRecord,
  ApiPredictionRecord,
} from "./types";

const API_BASE =
  typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL
    ? process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "")
    : "http://localhost:4000";

const WS_BASE =
  typeof process !== "undefined" && process.env.NEXT_PUBLIC_WS_URL
    ? process.env.NEXT_PUBLIC_WS_URL.replace(/\/$/, "")
    : "ws://localhost:4000";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function requestJson<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    let code = "REQUEST_FAILED";
    let message = `Request failed with status ${response.status}`;
    try {
      const body = (await response.json()) as { error?: { code?: string; message?: string } };
      if (body.error?.code) code = body.error.code;
      if (body.error?.message) message = body.error.message;
    } catch {
      // Keep fallback message
    }
    throw new ApiError(response.status, code, message);
  }

  return (await response.json()) as T;
}

export const apiClient = {
  health: () => requestJson<{ status: "ok" }>(API_ENDPOINTS.health),
  signup: (body: SignupRequest) =>
    requestJson<AuthResponse>(API_ENDPOINTS.signup, { method: "POST", body: JSON.stringify(body) }),
  login: (body: LoginRequest) =>
    requestJson<AuthResponse>(API_ENDPOINTS.login, { method: "POST", body: JSON.stringify(body) }),
  getMatches: (params?: { source?: string; status?: string; format?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    qs.set("limit", String(params?.limit ?? 200));
    if (params?.source) qs.set("source", params.source);
    if (params?.status) qs.set("status", params.status);
    if (params?.format) qs.set("format", params.format);
    return requestJson<{
      matches: ApiMatchRecord[];
      total?: number;
      lastSyncedAt?: string | null;
      syncComplete?: boolean;
      providerStatus?: {
        provider: string;
        enabled: boolean;
        configured: boolean;
        pollingEnabled: boolean;
        lastSuccessfulSyncAt: string | null;
        lastError: string | null;
        quotaExhausted: boolean;
        providerHitsToday: number | null;
        providerHitsLimit: number | null;
      } | null;
    }>(`${API_ENDPOINTS.matches}?${qs.toString()}`);
  },
  getMatchBalls: (matchId: string, since = 0) =>
    requestJson<{ balls: ApiBallRecord[] }>(API_ENDPOINTS.matchBalls(matchId, since)),
  submitPrediction: (matchId: string, body: SubmitPredictionRequest, token: string) =>
    requestJson<{ prediction: ApiPredictionRecord }>(
      API_ENDPOINTS.predictions(matchId),
      { method: "POST", body: JSON.stringify(body) },
      token,
    ),
  getMyPredictions: (matchId: string, token: string) =>
    requestJson<{ predictions: ApiPredictionRecord[] }>(
      API_ENDPOINTS.myPredictions(matchId),
      { method: "GET" },
      token,
    ),
  getLeaderboard: (matchId: string) =>
    requestJson<{ leaderboard: ApiLeaderboardRow[] }>(API_ENDPOINTS.leaderboard(matchId)),
  getChatHistory: (matchId: string) =>
    requestJson<{ messages: ApiChatRecord[] }>(API_ENDPOINTS.chat(matchId)),
  sendChat: (matchId: string, body: SendChatRequest, token: string) =>
    requestJson<{ message: ApiChatRecord }>(
      API_ENDPOINTS.chat(matchId),
      { method: "POST", body: JSON.stringify(body) },
      token,
    ),
  askMatch: (matchId: string, body: AskMatchRequest) =>
    requestJson<AskMatchResponse>(API_ENDPOINTS.ask(matchId), {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getFollows: (token: string) =>
    requestJson<{
      follows: Array<{
        kind: "team" | "player" | "competition" | "match";
        entityId: string;
        label: string;
        createdAt: string;
      }>;
    }>("/api/me/follows", { method: "GET" }, token),
  addFollow: (
    item: { kind: "team" | "player" | "competition" | "match"; entityId: string; label: string },
    token: string,
  ) =>
    requestJson<{
      follow: {
        kind: "team" | "player" | "competition" | "match";
        entityId: string;
        label: string;
        createdAt: string;
      };
    }>("/api/me/follows", { method: "POST", body: JSON.stringify(item) }, token),
  removeFollow: (
    item: { kind: "team" | "player" | "competition" | "match"; entityId: string },
    token: string,
  ) =>
    requestJson<{ removed: number }>(
      "/api/me/follows",
      { method: "DELETE", body: JSON.stringify(item) },
      token,
    ),
  syncFollows: (
    items: Array<{
      kind: "team" | "player" | "competition" | "match";
      entityId: string;
      label: string;
    }>,
    token: string,
  ) =>
    requestJson<{
      follows: Array<{
        kind: "team" | "player" | "competition" | "match";
        entityId: string;
        label: string;
        createdAt: string;
      }>;
    }>("/api/me/follows/sync", { method: "PUT", body: JSON.stringify({ items }) }, token),
  buildWebSocketUrl: (matchId: string, since = 0) =>
    `${WS_BASE}${API_ENDPOINTS.wsUrl(matchId, since)}`,
};
