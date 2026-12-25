import type { MatchStatus } from "@krikbuzz/shared";
import {
  buildInternalMatchId,
  deriveTeamCode,
  type NormalizedMatchSummary,
  type NormalizedScoreLine,
} from "../models/normalized-cricket-data.js";

export interface RawCricApiScore {
  r?: number;
  w?: number;
  o?: number;
  inning?: string;
}

export interface RawCricApiTeamInfo {
  name?: string;
  shortname?: string;
  img?: string;
}

export interface RawCricApiMatch {
  id?: string;
  name?: string;
  matchType?: string;
  status?: string;
  venue?: string;
  date?: string;
  dateTimeGMT?: string;
  teams?: string[];
  teamInfo?: RawCricApiTeamInfo[];
  score?: RawCricApiScore[];
  series_id?: string;
  bbbEnabled?: boolean;
  hasSquad?: boolean;
  matchStarted?: boolean;
  matchEnded?: boolean;
}

function normalizeFormat(raw?: string): string {
  const value = (raw ?? "t20").trim().toLowerCase();
  if (value === "t20" || value === "t20i") return "T20";
  if (value === "odi") return "ODI";
  if (value === "test") return "TEST";
  return value.toUpperCase();
}

export function normalizeCricApiStatus(raw: RawCricApiMatch): MatchStatus {
  const text = (raw.status ?? "").toLowerCase();
  const hasActiveScore =
    Array.isArray(raw.score) &&
    raw.score.some(
      (s) =>
        (typeof s.r === "number" && s.r > 0) ||
        (typeof s.w === "number" && s.w > 0) ||
        (typeof s.o === "number" && s.o > 0),
    );
  const isBreakOrPause =
    /\b(innings break|stumps|lunch|tea|rain delay|match delayed|play interrupted|interrupted|bad light)\b/.test(
      text,
    );

  if (
    raw.matchEnded ||
    /\b(won by|won|abandoned|cancelled|canceled|no result|match tied|tied|match drawn|draw)\b/.test(
      text,
    )
  ) {
    return "completed";
  }

  // An active score means play has started even if the provider left matchStarted=false.
  if (hasActiveScore) {
    if (isBreakOrPause) {
      return "innings_break";
    }
    return "live";
  }

  if (raw.matchStarted) {
    if (isBreakOrPause || text.includes("delay") || text.includes("rain")) {
      return "innings_break";
    }
    // CricAPI often retains toss text (e.g. "Haryana opt to bowl") before the first ball.
    const isTossOnly = /\b(opt to bat|opt to bowl|won the toss|elected to)\b/.test(text);
    if (isTossOnly) {
      return "upcoming";
    }
    return "live";
  }
  if (text.includes("live") || text.includes("in progress")) {
    return "live";
  }
  return "upcoming";
}

function extractSeriesFromName(name: string): string {
  const parts = name.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 3) {
    return parts.slice(2).join(", ");
  }
  return parts[0] ?? "Cricket Match";
}

function parseUtcTimestamp(raw: RawCricApiMatch): string | null {
  const candidate = raw.dateTimeGMT ?? raw.date;
  if (!candidate) return null;
  const iso = candidate.includes("T")
    ? candidate.endsWith("Z")
      ? candidate
      : `${candidate}Z`
    : `${candidate}T00:00:00Z`;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function parseScores(rawScores?: RawCricApiScore[]): NormalizedScoreLine[] {
  if (!Array.isArray(rawScores)) return [];
  return rawScores.map((s, idx) => ({
    inningsLabel: s.inning ?? `Innings ${idx + 1}`,
    inningsNumber: idx + 1,
    runs: typeof s.r === "number" ? s.r : 0,
    wickets: typeof s.w === "number" ? s.w : 0,
    overs: typeof s.o === "number" ? s.o : 0,
  }));
}

export function parseCricApiMatch(
  raw: RawCricApiMatch,
  provider = "cricketdata",
  nowIso = new Date().toISOString(),
): NormalizedMatchSummary | null {
  if (!raw.id || typeof raw.id !== "string") return null;

  const teams = Array.isArray(raw.teams) ? raw.teams : [];
  const teamInfo = Array.isArray(raw.teamInfo) ? raw.teamInfo : [];
  const nameA = teams[0] ?? teamInfo[0]?.name ?? "Team A";
  const nameB = teams[1] ?? teamInfo[1]?.name ?? "Team B";

  const infoA = teamInfo.find((t) => t.name?.toLowerCase() === nameA.toLowerCase()) ?? teamInfo[0];
  const infoB = teamInfo.find((t) => t.name?.toLowerCase() === nameB.toLowerCase()) ?? teamInfo[1];

  const matchName = raw.name ?? `${nameA} vs ${nameB}`;
  const scores = parseScores(raw.score);
  const bbbEnabled = Boolean(raw.bbbEnabled);
  const hasSquad = Boolean(raw.hasSquad);

  return {
    provider,
    externalMatchId: raw.id,
    internalId: buildInternalMatchId(provider, raw.id),
    seriesId: raw.series_id ?? null,
    series: extractSeriesFromName(matchName),
    name: matchName,
    format: normalizeFormat(raw.matchType),
    status: normalizeCricApiStatus(raw),
    statusText: raw.status ?? "",
    venue: raw.venue ?? "Venue TBA",
    scheduledAt: parseUtcTimestamp(raw),
    teamA: {
      name: nameA,
      code: (infoA?.shortname ?? deriveTeamCode(nameA)).toUpperCase(),
      imageUrl: infoA?.img ?? null,
    },
    teamB: {
      name: nameB,
      code: (infoB?.shortname ?? deriveTeamCode(nameB)).toUpperCase(),
      imageUrl: infoB?.img ?? null,
    },
    scores,
    matchStarted: Boolean(raw.matchStarted),
    matchEnded: Boolean(raw.matchEnded),
    bbbEnabled,
    hasSquad,
    capabilities: {
      hasScore: scores.length > 0,
      hasScorecard: Boolean(raw.matchStarted),
      hasBallByBall: bbbEnabled,
      hasSquad,
      hasCommentary: bbbEnabled,
      dataFreshness: "fresh",
    },
    lastSyncedAt: nowIso,
  };
}

export function parseCricApiMatchList(
  rawList: unknown,
  provider = "cricketdata",
  nowIso = new Date().toISOString(),
): NormalizedMatchSummary[] {
  if (!Array.isArray(rawList)) return [];
  const parsed: NormalizedMatchSummary[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== "object") continue;
    const match = parseCricApiMatch(item as RawCricApiMatch, provider, nowIso);
    if (match) parsed.push(match);
  }
  return parsed;
}
