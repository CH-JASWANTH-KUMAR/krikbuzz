import type { MatchStatus, PredictionBucket, UserRole } from "@krikbuzz/shared";
import type {
  MatchSource,
  NormalizedMatchSummary,
  NormalizedScoreLine,
} from "../modules/cricket-data/models/normalized-cricket-data.js";
import type { DeliveryInput, PersistedBall } from "../modules/matches/scoring.js";

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: UserRole;
  createdAt: Date;
}

export interface MatchRecord {
  id: string;
  series: string;
  venue: string;
  format: string;
  status: MatchStatus;
  source?: MatchSource;
  provider?: string | null;
  externalMatchId?: string | null;
  seriesId?: string | null;
  statusText?: string | null;
  scheduledAt?: Date | null;
  bbbEnabled?: boolean;
  hasSquad?: boolean;
  scores?: NormalizedScoreLine[];
  lastSyncedAt?: Date | null;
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
}

export interface PredictionRecord {
  id: string;
  matchId: string;
  userId: string;
  cycleNumber?: number;
  inningsNumber: number;
  overNumber: number;
  bucket: PredictionBucket;
  status: "pending" | "locked" | "settled";
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
  pointsAwarded: number | null;
  createdAt: Date;
  settledAt: Date | null;
}

export interface InningsSummaryRecord {
  id: string;
  matchId: string;
  cycleNumber: number;
  inningsNumber: number;
  summary: string;
  highlights: string[];
  source: string;
  createdAt: Date;
}

export interface LeaderboardRow {
  rank: number;
  userId: string;
  name: string;
  points: number;
  exactCount: number;
  adjacentCount: number;
  predictionsCount: number;
}

export interface ChatRecord {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: Date;
}

export interface KrikbuzzRepository {
  // Users
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(userId: string): Promise<UserRecord | null>;
  createUser(input: { email: string; passwordHash: string; name: string; role: UserRole }): Promise<UserRecord>;

  // Matches & balls
  listMatches(): Promise<MatchRecord[]>;
  getMatchById(matchId: string): Promise<MatchRecord | null>;
  ensureDemoMatch(): Promise<MatchRecord>;
  updateMatchState(
    matchId: string,
    patch: { currentInnings?: 1 | 2; target?: number | null; status?: MatchStatus },
  ): Promise<MatchRecord>;
  getBallsSince(matchId: string, sinceSeq: number): Promise<PersistedBall[]>;
  appendDelivery(matchId: string, input: DeliveryInput): Promise<{ ball: PersistedBall; match: MatchRecord }>;
  updateBallCommentary(
    matchId: string,
    seq: number,
    commentary: string,
    status?: "fallback" | "ready" | "failed",
  ): Promise<void>;
  advanceDemoCycle(matchId: string): Promise<MatchRecord>;

  // Innings summaries (G2)
  saveInningsSummary(input: {
    matchId: string;
    cycleNumber: number;
    inningsNumber: number;
    summary: string;
    highlights: string[];
    source: string;
  }): Promise<InningsSummaryRecord>;
  getInningsSummaries(matchId: string, cycleNumber?: number): Promise<InningsSummaryRecord[]>;

  // Predictions & leaderboard
  createPrediction(input: {
    matchId: string;
    userId: string;
    cycleNumber?: number;
    inningsNumber: number;
    overNumber: number;
    bucket: PredictionBucket;
  }): Promise<PredictionRecord>;
  getUserPredictions(matchId: string, userId: string, cycleNumber?: number): Promise<PredictionRecord[]>;
  lockPredictionsForOver(
    matchId: string,
    inningsNumber: number,
    overNumber: number,
    cycleNumber?: number,
  ): Promise<number>;
  settlePredictionsForOver(
    matchId: string,
    inningsNumber: number,
    overNumber: number,
    actualRuns: number,
    cycleNumber?: number,
  ): Promise<PredictionRecord[]>;
  getLeaderboard(matchId: string): Promise<LeaderboardRow[]>;

  // Chat
  createChatMessage(input: { matchId: string; userId: string; text: string }): Promise<ChatRecord>;
  listChatMessages(matchId: string, limit?: number): Promise<ChatRecord[]>;

  // Optional distributed simulator lock (implemented by DrizzleRepository)
  acquireSimulatorLock?(matchId: string, holderId: string, ttlMs: number): Promise<boolean>;
  releaseSimulatorLock?(matchId: string, holderId: string): Promise<void>;
  upsertProviderMatch?(summary: NormalizedMatchSummary): Promise<MatchRecord>;
  close?(): Promise<void>;
}
