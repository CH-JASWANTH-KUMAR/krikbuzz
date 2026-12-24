import type { BallEventType, MatchStatus, PredictionBucket } from "@krikbuzz/shared";

export interface TeamInfo {
  id: string;
  name: string;
  shortCode: string;
  accentTone: "primary" | "accent" | "subtle";
}

export interface BattingRow {
  id: string;
  name: string;
  dismissal: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  onStrike?: boolean;
  isOut: boolean;
}

export interface BowlingRow {
  id: string;
  name: string;
  legalBalls: number;
  maidens: number;
  runs: number;
  wickets: number;
  isCurrent?: boolean;
}

export interface InningsSummary {
  number: 1 | 2;
  teamCode: string;
  teamName: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
  };
  batting: BattingRow[];
  bowling: BowlingRow[];
  fallOfWickets: Array<{ wicket: number; score: number; over: string; batter: string }>;
}

export interface BallRecord {
  seq: number;
  innings: 1 | 2;
  overLabel: string;
  overNumber: number;
  runs: number;
  eventType: BallEventType;
  label: string;
  isWicket: boolean;
  isBoundary: boolean;
  batter: string;
  bowler: string;
  commentary: string;
  isAiGenerated: boolean;
  timestamp: string;
}

export interface MatchDetail {
  id: string;
  isSampleData: boolean;
  series: string;
  venue: string;
  format: "T20" | "ODI" | "TEST";
  status: MatchStatus;
  scheduledAt: string;
  tossSummary: string;
  statusNote: string;
  teamA: TeamInfo;
  teamB: TeamInfo;
  currentInnings: 1 | 2;
  target?: number;
  partnership: { runs: number; balls: number };
  latestSeq: number;
  innings: InningsSummary[];
  currentOverBalls: BallRecord[];
  recentBalls: BallRecord[];
}

export interface PredictionItem {
  id: string;
  matchId: string;
  innings: 1 | 2;
  over: number;
  status: "open" | "locked" | "settled";
  selectedBucket?: PredictionBucket;
  actualRuns?: number;
  actualBucket?: PredictionBucket;
  pointsAwarded?: 0 | 3 | 10;
  lockNote: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  exactCount: number;
  adjacentCount: number;
  predictionsCount: number;
  rankDelta: number;
  isCurrentUser?: boolean;
}

export interface ChatMessageItem {
  id: string;
  userId: string;
  userName: string;
  text: string;
  timestamp: string;
  isSample?: boolean;
  isLocalPreview?: boolean;
}
