import type { MatchStatus, PredictionBucket } from "@krikbuzz/shared";

export interface ApiInningsScore {
  inningsNumber: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  extras: { wides: number; noBalls: number; byes: number; legByes: number };
}

export interface ApiMatchCapabilities {
  hasScore: boolean;
  hasScorecard: boolean;
  hasBallByBall: boolean;
  hasSquad: boolean;
  hasCommentary: boolean;
  dataFreshness: "fresh" | "stale" | "unknown";
}

export interface ApiProviderScoreLine {
  inningsLabel: string;
  inningsNumber: number;
  runs: number;
  wickets: number;
  overs: number;
}

export interface ApiMatchRecord {
  id: string;
  series: string;
  venue: string;
  format: string;
  status: MatchStatus;
  source?: "simulated" | "provider_live" | "manual";
  statusText?: string | null;
  scheduledAt?: string | null;
  bbbEnabled?: boolean;
  hasSquad?: boolean;
  lastSyncedAt?: string | null;
  teamAName: string;
  teamACode: string;
  teamBName: string;
  teamBCode: string;
  tossSummary: string;
  currentInnings: number;
  cycleNumber?: number;
  nextSeq: number;
  target: number | null;
  oversPerInnings: number;
  scores?: ApiProviderScoreLine[];
  score?: ApiInningsScore;
  capabilities?: ApiMatchCapabilities;
}

export interface ApiBallRecord {
  id: string;
  matchId: string;
  seq: number;
  cycleNumber?: number;
  inningsNumber: number;
  overNumber: number;
  legalBallInOver: number;
  isLegalDelivery: boolean;
  batterName: string;
  bowlerName: string;
  runsBatter: number;
  runsExtras: number;
  totalRuns: number;
  extraType: "none" | "wide" | "no_ball" | "bye" | "leg_bye";
  isWicket: boolean;
  wicketType: string | null;
  dismissedBatter: string | null;
  commentary: string | null;
  commentaryStatus: string;
  createdAt: string;
}

export interface ApiLeaderboardRow {
  rank: number;
  userId: string;
  name: string;
  points: number;
  exactCount: number;
  adjacentCount: number;
  predictionsCount: number;
}

export interface ApiChatRecord {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export interface ApiPredictionRecord {
  id: string;
  matchId: string;
  userId: string;
  inningsNumber: number;
  overNumber: number;
  bucket: PredictionBucket;
  status: "pending" | "locked" | "settled";
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
  pointsAwarded: number | null;
  createdAt: string;
  settledAt: string | null;
}
