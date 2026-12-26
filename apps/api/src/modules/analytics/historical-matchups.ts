/**
 * Isolated Cricsheet JSON historical parser & batter-vs-bowler aggregator.
 *
 * Data license: Open Data Commons Attribution License (ODC-By) — https://cricsheet.org/
 * Strictly separated from live CricketData provider records and the demo simulator.
 */

export interface CricsheetDelivery {
  batter: string;
  bowler: string;
  runs: {
    batter: number;
    extras: number;
    total: number;
  };
  extras?: {
    wides?: number;
    noballs?: number;
    byes?: number;
    legbyes?: number;
    penalty?: number;
  };
  wickets?: Array<{
    player_out: string;
    kind: string;
  }>;
}

export interface CricsheetMatchFile {
  info: {
    match_type?: string;
    dates?: string[];
    teams?: string[];
    event?: { name?: string };
  };
  innings: Array<{
    team?: string;
    overs: Array<{
      over: number;
      deliveries: CricsheetDelivery[];
    }>;
  }>;
}

export interface HistoricalMatchupSummary {
  batter: string;
  bowler: string;
  format: string;
  matches: number;
  ballsFaced: number;
  runs: number;
  fours: number;
  sixes: number;
  dotBalls: number;
  dismissals: number;
  strikeRate: number;
  dotBallPct: number;
  boundaryPct: number;
  insufficientSample: boolean;
  dateRange: { from: string | null; to: string | null };
  attribution: string;
}

const NON_BOWLER_DISMISSALS = new Set([
  "run out",
  "retired hurt",
  "retired out",
  "obstructing the field",
  "timed out",
  "handled the ball",
]);

const MIN_HISTORICAL_BALLS = 6;

export function normalizePlayerKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export class HistoricalMatchupStore {
  private readonly importedMatchIds = new Set<string>();
  private readonly records: Array<{
    matchId: string;
    format: string;
    date: string | null;
    batterKey: string;
    batterName: string;
    bowlerKey: string;
    bowlerName: string;
    batterRuns: number;
    isWide: boolean;
    isNoBall: boolean;
    isLegalBall: boolean;
    isDot: boolean;
    isBowlerWicket: boolean;
  }> = [];

  /**
   * Idempotently imports one parsed Cricsheet JSON match.
   * Re-importing the same sourceMatchId is a no-op.
   */
  importMatch(sourceMatchId: string, data: CricsheetMatchFile): {
    imported: boolean;
    deliveriesAdded: number;
  } {
    if (this.importedMatchIds.has(sourceMatchId)) {
      return { imported: false, deliveriesAdded: 0 };
    }
    this.importedMatchIds.add(sourceMatchId);

    const format = (data.info.match_type ?? "UNKNOWN").trim().toUpperCase();
    const date = data.info.dates?.[0] ?? null;
    let added = 0;

    for (const innings of data.innings ?? []) {
      for (const over of innings.overs ?? []) {
        for (const d of over.deliveries ?? []) {
          const isWide = Boolean(d.extras?.wides && d.extras.wides > 0);
          const isNoBall = Boolean(d.extras?.noballs && d.extras.noballs > 0);
          const isLegalBall = !isWide && !isNoBall;
          const batterRuns = d.runs?.batter ?? 0;
          const isBowlerWicket = (d.wickets ?? []).some(
            (w) => !NON_BOWLER_DISMISSALS.has(w.kind.trim().toLowerCase()),
          );
          const isDot = !isWide && batterRuns === 0 && (d.wickets?.length ?? 0) === 0;

          this.records.push({
            matchId: sourceMatchId,
            format,
            date,
            batterKey: normalizePlayerKey(d.batter),
            batterName: d.batter.trim(),
            bowlerKey: normalizePlayerKey(d.bowler),
            bowlerName: d.bowler.trim(),
            batterRuns,
            isWide,
            isNoBall,
            isLegalBall,
            isDot,
            isBowlerWicket,
          });
          added += 1;
        }
      }
    }

    return { imported: true, deliveriesAdded: added };
  }

  getImportSummary(): { matchesImported: number; deliveriesImported: number; attribution: string } {
    return {
      matchesImported: this.importedMatchIds.size,
      deliveriesImported: this.records.length,
      attribution: "Cricsheet (https://cricsheet.org/) — Open Data Commons Attribution License (ODC-By)",
    };
  }

  queryMatchup(
    batter: string,
    bowler: string,
    format?: string,
  ): HistoricalMatchupSummary {
    const bKey = normalizePlayerKey(batter);
    const bowlKey = normalizePlayerKey(bowler);
    const fmt = format?.trim().toUpperCase();

    const filtered = this.records.filter(
      (r) => r.batterKey === bKey && r.bowlerKey === bowlKey && (!fmt || r.format === fmt),
    );

    const matchIds = new Set<string>();
    const dates: string[] = [];
    let ballsFaced = 0;
    let runs = 0;
    let fours = 0;
    let sixes = 0;
    let dotBalls = 0;
    let dismissals = 0;

    for (const r of filtered) {
      matchIds.add(r.matchId);
      if (r.date) dates.push(r.date);
      // Standard cricket rule: wides do NOT count as balls faced; no-balls DO count.
      if (!r.isWide) ballsFaced += 1;
      runs += r.batterRuns;
      if (r.batterRuns === 4) fours += 1;
      if (r.batterRuns === 6) sixes += 1;
      if (r.isDot) dotBalls += 1;
      if (r.isBowlerWicket) dismissals += 1;
    }

    dates.sort();

    return {
      batter: filtered[0]?.batterName ?? batter.trim(),
      bowler: filtered[0]?.bowlerName ?? bowler.trim(),
      format: fmt ?? "ALL",
      matches: matchIds.size,
      ballsFaced,
      runs,
      fours,
      sixes,
      dotBalls,
      dismissals,
      strikeRate: ballsFaced > 0 ? Number(((runs / ballsFaced) * 100).toFixed(1)) : 0,
      dotBallPct: ballsFaced > 0 ? Number(((dotBalls / ballsFaced) * 100).toFixed(1)) : 0,
      boundaryPct: ballsFaced > 0 ? Number((((fours + sixes) / ballsFaced) * 100).toFixed(1)) : 0,
      insufficientSample: ballsFaced < MIN_HISTORICAL_BALLS,
      dateRange: {
        from: dates[0] ?? null,
        to: dates[dates.length - 1] ?? null,
      },
      attribution: "Cricsheet (https://cricsheet.org/) — ODC-By",
    };
  }
}
