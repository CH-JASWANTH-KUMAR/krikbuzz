import type {
  NormalizedBallEvent,
  NormalizedMatchScorecard,
  NormalizedMatchSummary,
  NormalizedSquadTeam,
  ProviderResult,
} from "../models/normalized-cricket-data.js";

export interface CricketDataProvider {
  readonly name: string;
  isConfigured(): boolean;
  getLiveMatches(): Promise<ProviderResult<NormalizedMatchSummary[]>>;
  getUpcomingMatches(): Promise<ProviderResult<NormalizedMatchSummary[]>>;
  getRecentMatches(): Promise<ProviderResult<NormalizedMatchSummary[]>>;
  getMatchDetails(externalMatchId: string): Promise<ProviderResult<NormalizedMatchSummary | null>>;
  getMatchScorecard(
    externalMatchId: string,
  ): Promise<ProviderResult<NormalizedMatchScorecard | null>>;
  getBallByBall(externalMatchId: string): Promise<ProviderResult<NormalizedBallEvent[]>>;
  getPlayingXI(externalMatchId: string): Promise<ProviderResult<NormalizedSquadTeam[]>>;
}
