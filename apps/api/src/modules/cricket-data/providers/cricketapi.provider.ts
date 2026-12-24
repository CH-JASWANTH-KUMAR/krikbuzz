import {
  deriveTeamCode,
  redactSecret,
  type NormalizedBallEvent,
  type NormalizedMatchScorecard,
  type NormalizedMatchSummary,
  type NormalizedSquadTeam,
  type ProviderQuotaInfo,
  type ProviderResult,
} from "../models/normalized-cricket-data.js";
import { parseCricApiBalls } from "../parsers/ball.parser.js";
import { parseCricApiMatch, parseCricApiMatchList } from "../parsers/match.parser.js";
import { parseCricApiScorecard } from "../parsers/scorecard.parser.js";
import type { CricketDataProvider } from "./cricket-data.provider.js";

export class CricketProviderError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number | null,
    public readonly code: string,
  ) {
    super(message);
    this.name = "CricketProviderError";
  }
}

interface CricApiEnvelope {
  status?: string;
  reason?: string;
  data?: unknown;
  info?: ProviderQuotaInfo;
}

export class CricketDataOrgProvider implements CricketDataProvider {
  readonly name = "cricketdata";
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor(options: {
    baseUrl: string;
    apiKey?: string;
    timeoutMs?: number;
    fetchImpl?: typeof fetch;
  }) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.apiKey = options.apiKey?.trim() ?? "";
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  private async request(
    endpoint: string,
    params: Record<string, string> = {},
  ): Promise<{ data: unknown; quota?: ProviderQuotaInfo; fetchedAt: string }> {
    if (!this.isConfigured()) {
      throw new CricketProviderError(
        "CRICKET_API_KEY is not configured on the server.",
        503,
        "PROVIDER_NOT_CONFIGURED",
      );
    }

    const url = new URL(`${this.baseUrl}${endpoint}`);
    url.searchParams.set("apikey", this.apiKey);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }

    let response: Response;
    try {
      response = await this.fetchImpl(url.toString(), {
        signal: AbortSignal.timeout(this.timeoutMs),
        headers: { Accept: "application/json" },
      });
    } catch (err) {
      const safe = redactSecret(err instanceof Error ? err.message : String(err), this.apiKey);
      throw new CricketProviderError(
        `CricketData network error on ${endpoint}: ${safe}`,
        null,
        "PROVIDER_NETWORK_ERROR",
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new CricketProviderError(
        "CricketData rejected the configured API key.",
        response.status,
        "PROVIDER_AUTH_FAILED",
      );
    }
    if (response.status === 429) {
      throw new CricketProviderError(
        "CricketData rate limit or daily quota reached.",
        429,
        "PROVIDER_RATE_LIMITED",
      );
    }
    if (!response.ok) {
      throw new CricketProviderError(
        `CricketData returned HTTP ${response.status} on ${endpoint}.`,
        response.status,
        "PROVIDER_HTTP_ERROR",
      );
    }

    let json: CricApiEnvelope;
    try {
      json = (await response.json()) as CricApiEnvelope;
    } catch {
      throw new CricketProviderError(
        `CricketData returned malformed JSON on ${endpoint}.`,
        502,
        "PROVIDER_MALFORMED_JSON",
      );
    }

    if (json.status === "failure") {
      const safeReason = redactSecret(json.reason ?? "Provider returned failure status", this.apiKey);
      const isQuota = /hits|limit|blocked|quota/i.test(safeReason);
      throw new CricketProviderError(
        safeReason,
        isQuota ? 429 : 502,
        isQuota ? "PROVIDER_QUOTA_EXHAUSTED" : "PROVIDER_FAILURE",
      );
    }

    return {
      data: json.data,
      quota: json.info,
      fetchedAt: new Date().toISOString(),
    };
  }

  async getLiveMatches(): Promise<ProviderResult<NormalizedMatchSummary[]>> {
    const res = await this.request("/currentMatches", { offset: "0" });
    return {
      data: parseCricApiMatchList(res.data, this.name, res.fetchedAt),
      meta: {
        provider: this.name,
        endpoint: "/currentMatches",
        quota: res.quota,
        fetchedAt: res.fetchedAt,
      },
    };
  }

  async getUpcomingMatches(): Promise<ProviderResult<NormalizedMatchSummary[]>> {
    const res = await this.request("/matches", { offset: "0" });
    const all = parseCricApiMatchList(res.data, this.name, res.fetchedAt);
    return {
      data: all.filter((m) => m.status === "upcoming"),
      meta: {
        provider: this.name,
        endpoint: "/matches",
        quota: res.quota,
        fetchedAt: res.fetchedAt,
      },
    };
  }

  async getRecentMatches(): Promise<ProviderResult<NormalizedMatchSummary[]>> {
    const res = await this.request("/currentMatches", { offset: "0" });
    const all = parseCricApiMatchList(res.data, this.name, res.fetchedAt);
    return {
      data: all.filter((m) => m.status === "completed"),
      meta: {
        provider: this.name,
        endpoint: "/currentMatches",
        quota: res.quota,
        fetchedAt: res.fetchedAt,
      },
    };
  }

  async getMatchDetails(
    externalMatchId: string,
  ): Promise<ProviderResult<NormalizedMatchSummary | null>> {
    const res = await this.request("/match_info", { id: externalMatchId });
    const parsed =
      res.data && typeof res.data === "object"
        ? parseCricApiMatch(res.data, this.name, res.fetchedAt)
        : null;
    return {
      data: parsed,
      meta: {
        provider: this.name,
        endpoint: "/match_info",
        quota: res.quota,
        fetchedAt: res.fetchedAt,
      },
    };
  }

  async getMatchScorecard(
    externalMatchId: string,
  ): Promise<ProviderResult<NormalizedMatchScorecard | null>> {
    const res = await this.request("/match_scorecard", { id: externalMatchId });
    return {
      data: parseCricApiScorecard(res.data, externalMatchId, this.name, res.fetchedAt),
      meta: {
        provider: this.name,
        endpoint: "/match_scorecard",
        quota: res.quota,
        fetchedAt: res.fetchedAt,
      },
    };
  }

  async getBallByBall(externalMatchId: string): Promise<ProviderResult<NormalizedBallEvent[]>> {
    const res = await this.request("/match_bbb", { id: externalMatchId });
    return {
      data: parseCricApiBalls(res.data),
      meta: {
        provider: this.name,
        endpoint: "/match_bbb",
        quota: res.quota,
        fetchedAt: res.fetchedAt,
      },
    };
  }

  async getPlayingXI(externalMatchId: string): Promise<ProviderResult<NormalizedSquadTeam[]>> {
    const res = await this.request("/match_squad", { id: externalMatchId });
    const rawList = Array.isArray(res.data) ? res.data : [];
    const teams: NormalizedSquadTeam[] = rawList.map((entry) => {
      const team = entry as {
        teamName?: string;
        shortname?: string;
        players?: Array<{
          id?: string;
          name?: string;
          role?: string;
          battingStyle?: string;
          bowlingStyle?: string;
        }>;
      };
      const name = team.teamName ?? "Team";
      return {
        teamName: name,
        teamCode: (team.shortname ?? deriveTeamCode(name)).toUpperCase(),
        players: (team.players ?? []).map((p, idx) => ({
          id: p.id ?? `${name}-${idx}`,
          name: p.name ?? "Player",
          role: p.role ?? "Player",
          battingStyle: p.battingStyle,
          bowlingStyle: p.bowlingStyle,
        })),
      };
    });

    return {
      data: teams,
      meta: {
        provider: this.name,
        endpoint: "/match_squad",
        quota: res.quota,
        fetchedAt: res.fetchedAt,
      },
    };
  }
}
