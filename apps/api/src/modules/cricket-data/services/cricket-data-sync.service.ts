import type { KrikbuzzRepository } from "../../../repositories/types.js";
import type { AppLogger } from "../../../utils/logger.js";
import type { MatchWebSocketHub } from "../../../websocket/hub.js";
import type { NormalizedMatchSummary } from "../models/normalized-cricket-data.js";

export interface SyncSummary {
  upserted: number;
  liveCount: number;
  upcomingCount: number;
  completedCount: number;
  syncedAt: string;
}

export class CricketDataSyncService {
  constructor(
    private readonly repo: KrikbuzzRepository,
    private readonly hub: MatchWebSocketHub | undefined,
    private readonly logger: AppLogger,
  ) {}

  async persistMatches(matches: NormalizedMatchSummary[]): Promise<SyncSummary> {
    let upserted = 0;
    let liveCount = 0;
    let upcomingCount = 0;
    let completedCount = 0;
    const syncedAt = new Date().toISOString();

    for (const match of matches) {
      if (match.status === "live" || match.status === "innings_break") liveCount += 1;
      else if (match.status === "upcoming") upcomingCount += 1;
      else if (match.status === "completed") completedCount += 1;

      if (this.repo.upsertProviderMatch) {
        await this.repo.upsertProviderMatch(match);
        upserted += 1;
      }

      if (this.hub && (match.status === "live" || match.status === "innings_break")) {
        this.hub.broadcastJson(match.internalId, {
          type: "match.snapshot",
          matchId: match.internalId,
          source: "provider_live",
          status: match.status,
          statusText: match.statusText,
          scores: match.scores,
          lastSyncedAt: match.lastSyncedAt,
        });
      }
    }

    this.logger.info(
      { upserted, liveCount, upcomingCount, completedCount },
      "Synchronized external cricket matches",
    );

    return { upserted, liveCount, upcomingCount, completedCount, syncedAt };
  }
}
