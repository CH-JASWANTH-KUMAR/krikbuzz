import type {
  NormalizedBattingRow,
  NormalizedBowlingRow,
  NormalizedInningsScorecard,
  NormalizedMatchScorecard,
} from "../models/normalized-cricket-data.js";

interface RawScorecardPayload {
  id?: string;
  status?: string;
  tossWinner?: string;
  tossChoice?: string;
  matchStarted?: boolean;
  matchEnded?: boolean;
  score?: Array<{ r?: number; w?: number; o?: number; inning?: string }>;
  scorecard?: Array<{
    inning?: string;
    batting?: Array<{
      batsman?: { id?: string; name?: string };
      "dismissal-text"?: string;
      r?: number;
      b?: number;
      "4s"?: number;
      "6s"?: number;
      sr?: number;
    }>;
    bowling?: Array<{
      bowler?: { id?: string; name?: string };
      o?: number;
      m?: number;
      r?: number;
      w?: number;
      nb?: number;
      wd?: number;
      eco?: number;
    }>;
    extras?: Record<string, unknown>;
    totals?: Record<string, unknown>;
  }>;
}

/**
 * Converts cricket overs notation (e.g. 12.4 => 12 overs + 4 legal balls) to total legal balls.
 */
export function oversToLegalBalls(overs: number): number {
  if (!Number.isFinite(overs) || overs <= 0) return 0;
  const whole = Math.floor(overs);
  const fractionBalls = Math.round((overs - whole) * 10);
  const clampedBalls = Math.max(0, Math.min(5, fractionBalls));
  return whole * 6 + clampedBalls;
}

export function computeRunRateFromOvers(runs: number, overs: number): number {
  const legalBalls = oversToLegalBalls(overs);
  if (legalBalls <= 0) return 0;
  return (runs * 6) / legalBalls;
}

export function parseCricApiScorecard(
  raw: unknown,
  externalMatchId: string,
  provider = "cricketdata",
  fetchedAt = new Date().toISOString(),
): NormalizedMatchScorecard | null {
  if (!raw || typeof raw !== "object") return null;
  const payload = raw as RawScorecardPayload;
  const rawInnings = Array.isArray(payload.scorecard) ? payload.scorecard : [];
  const rawScores = Array.isArray(payload.score) ? payload.score : [];

  const innings: NormalizedInningsScorecard[] = rawInnings.map((inn, idx) => {
    const label = inn.inning ?? rawScores[idx]?.inning ?? `Innings ${idx + 1}`;
    const scoreMeta =
      rawScores.find((s) => (s.inning ?? "").toLowerCase() === label.toLowerCase()) ??
      rawScores[idx];

    const batting: NormalizedBattingRow[] = (inn.batting ?? []).map((b) => {
      const dismissalText = (b["dismissal-text"] ?? "not out").trim();
      const lower = dismissalText.toLowerCase();
      return {
        playerId: b.batsman?.id ?? null,
        playerName: b.batsman?.name ?? "Unknown",
        dismissal: dismissalText,
        isNotOut: lower === "not out" || lower === "batting",
        runs: typeof b.r === "number" ? b.r : 0,
        balls: typeof b.b === "number" ? b.b : 0,
        fours: typeof b["4s"] === "number" ? b["4s"] : 0,
        sixes: typeof b["6s"] === "number" ? b["6s"] : 0,
        strikeRate: typeof b.sr === "number" ? b.sr : 0,
      };
    });

    const bowling: NormalizedBowlingRow[] = (inn.bowling ?? []).map((bw) => ({
      playerId: bw.bowler?.id ?? null,
      playerName: bw.bowler?.name ?? "Unknown",
      overs: typeof bw.o === "number" ? bw.o : 0,
      maidens: typeof bw.m === "number" ? bw.m : 0,
      runs: typeof bw.r === "number" ? bw.r : 0,
      wickets: typeof bw.w === "number" ? bw.w : 0,
      noBalls: typeof bw.nb === "number" ? bw.nb : 0,
      wides: typeof bw.wd === "number" ? bw.wd : 0,
      economy: typeof bw.eco === "number" ? bw.eco : 0,
    }));

    const extrasDetail: Record<string, number> = {};
    if (inn.extras && typeof inn.extras === "object") {
      for (const [k, v] of Object.entries(inn.extras)) {
        if (typeof v === "number") extrasDetail[k] = v;
      }
    }

    return {
      inningsLabel: label,
      runs: typeof scoreMeta?.r === "number" ? scoreMeta.r : 0,
      wickets: typeof scoreMeta?.w === "number" ? scoreMeta.w : 0,
      overs: typeof scoreMeta?.o === "number" ? scoreMeta.o : 0,
      extras: typeof extrasDetail.r === "number" ? extrasDetail.r : 0,
      extrasDetail: Object.keys(extrasDetail).length > 0 ? extrasDetail : null,
      totals: inn.totals && Object.keys(inn.totals).length > 0 ? inn.totals : null,
      batting,
      bowling,
    };
  });

  const hasBattingStats = innings.some((i) => i.batting.length > 0);
  const hasBowlingStats = innings.some((i) => i.bowling.length > 0);

  return {
    provider,
    externalMatchId: payload.id ?? externalMatchId,
    statusText: payload.status ?? "",
    tossWinner: payload.tossWinner ?? null,
    tossChoice: payload.tossChoice ?? null,
    matchStarted: Boolean(payload.matchStarted),
    matchEnded: Boolean(payload.matchEnded),
    hasBattingStats,
    hasBowlingStats,
    innings,
    fetchedAt,
  };
}
