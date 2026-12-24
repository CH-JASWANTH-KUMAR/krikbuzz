import type { MatchStatus } from "@krikbuzz/shared";

export type MatchSource = "simulated" | "provider_live" | "manual";

export interface NormalizedTeam {
  name: string;
  code: string;
  imageUrl?: string | null;
}

export interface NormalizedScoreLine {
  inningsLabel: string;
  inningsNumber: number;
  runs: number;
  wickets: number;
  overs: number;
}

export interface MatchCapabilities {
  hasScore: boolean;
  hasScorecard: boolean;
  hasBallByBall: boolean;
  hasSquad: boolean;
  hasCommentary: boolean;
  dataFreshness: "fresh" | "stale" | "unknown";
}

export interface NormalizedMatchSummary {
  provider: string;
  externalMatchId: string;
  internalId: string;
  seriesId: string | null;
  series: string;
  name: string;
  format: string;
  status: MatchStatus;
  statusText: string;
  venue: string;
  scheduledAt: string | null;
  teamA: NormalizedTeam;
  teamB: NormalizedTeam;
  scores: NormalizedScoreLine[];
  matchStarted: boolean;
  matchEnded: boolean;
  bbbEnabled: boolean;
  hasSquad: boolean;
  capabilities?: MatchCapabilities;
  lastSyncedAt: string;
}

export interface NormalizedBattingRow {
  playerId?: string | null;
  playerName: string;
  dismissal: string;
  isNotOut?: boolean;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
}

export interface NormalizedBowlingRow {
  playerId?: string | null;
  playerName: string;
  overs: number;
  maidens: number;
  runs: number;
  wickets: number;
  noBalls?: number;
  wides?: number;
  economy: number;
}

export interface NormalizedInningsScorecard {
  inningsLabel: string;
  runs: number;
  wickets: number;
  overs: number;
  extras: number;
  extrasDetail?: Record<string, number> | null;
  totals?: Record<string, unknown> | null;
  batting: NormalizedBattingRow[];
  bowling: NormalizedBowlingRow[];
}

export interface NormalizedMatchScorecard {
  provider: string;
  externalMatchId: string;
  statusText: string;
  tossWinner?: string | null;
  tossChoice?: string | null;
  matchStarted?: boolean;
  matchEnded?: boolean;
  hasBattingStats?: boolean;
  hasBowlingStats?: boolean;
  innings: NormalizedInningsScorecard[];
  fetchedAt: string;
}

export interface NormalizedBallEvent {
  externalBallId: string;
  inningsNumber: number;
  overNumber: number;
  ballInOver: number;
  isLegalDelivery: boolean;
  batterName: string;
  bowlerName: string;
  runsBatter: number;
  runsExtras: number;
  totalRuns: number;
  extraType: "none" | "wide" | "no_ball" | "bye" | "leg_bye";
  isWicket: boolean;
  commentary: string | null;
}

export interface NormalizedSquadTeam {
  teamName: string;
  teamCode: string;
  players: Array<{
    id: string;
    name: string;
    role: string;
    battingStyle?: string;
    bowlingStyle?: string;
  }>;
}

export interface ProviderQuotaInfo {
  hitsToday?: number;
  hitsUsed?: number;
  hitsLimit?: number;
  totalRows?: number;
  offsetRows?: number;
  cache?: number;
}

export interface ProviderResponseMeta {
  provider: string;
  endpoint: string;
  quota?: ProviderQuotaInfo;
  fetchedAt: string;
  fromCache?: boolean;
  stale?: boolean;
  pagesRequested?: number;
  rowsReceived?: number;
  providerTotalRows?: number | null;
  syncComplete?: boolean;
  paginationCompleteUnconfirmed?: boolean;
}

export interface ProviderResult<T> {
  data: T;
  meta: ProviderResponseMeta;
}

export function redactSecret(text: string, secret?: string): string {
  if (!secret) return text;
  const escaped = encodeURIComponent(secret);
  return text.replaceAll(secret, "[REDACTED]").replaceAll(escaped, "[REDACTED]");
}

export function buildInternalMatchId(provider: string, externalMatchId: string): string {
  return `${provider}_${externalMatchId}`;
}

export function deriveTeamCode(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return words
      .slice(0, 3)
      .map((w) => w[0] ?? "")
      .join("")
      .toUpperCase();
  }
  return name.slice(0, 3).toUpperCase() || "TBD";
}
