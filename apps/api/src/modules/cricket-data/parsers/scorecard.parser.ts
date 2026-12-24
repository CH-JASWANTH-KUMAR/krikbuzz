import type {
  NormalizedBattingRow,
  NormalizedBowlingRow,
  NormalizedInningsScorecard,
  NormalizedMatchScorecard,
} from "../models/normalized-cricket-data.js";

interface RawScorecardPayload {
  id?: string;
  status?: string;
  score?: Array<{ r?: number; w?: number; o?: number; inning?: string }>;
  scorecard?: Array<{
    inning?: string;
    batting?: Array<{
      batsman?: { name?: string };
      "dismissal-text"?: string;
      r?: number;
      b?: number;
      "4s"?: number;
      "6s"?: number;
      sr?: number;
    }>;
    bowling?: Array<{
      bowler?: { name?: string };
      o?: number;
      m?: number;
      r?: number;
      w?: number;
      eco?: number;
    }>;
    extras?: { r?: number };
  }>;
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

  const innings: NormalizedInningsScorecard[] = rawInnings.map((inn, idx) => {
    const scoreMeta = payload.score?.[idx];
    const batting: NormalizedBattingRow[] = (inn.batting ?? []).map((b) => ({
      playerName: b.batsman?.name ?? "Unknown",
      dismissal: b["dismissal-text"] ?? "not out",
      runs: typeof b.r === "number" ? b.r : 0,
      balls: typeof b.b === "number" ? b.b : 0,
      fours: typeof b["4s"] === "number" ? b["4s"] : 0,
      sixes: typeof b["6s"] === "number" ? b["6s"] : 0,
      strikeRate: typeof b.sr === "number" ? b.sr : 0,
    }));

    const bowling: NormalizedBowlingRow[] = (inn.bowling ?? []).map((bw) => ({
      playerName: bw.bowler?.name ?? "Unknown",
      overs: typeof bw.o === "number" ? bw.o : 0,
      maidens: typeof bw.m === "number" ? bw.m : 0,
      runs: typeof bw.r === "number" ? bw.r : 0,
      wickets: typeof bw.w === "number" ? bw.w : 0,
      economy: typeof bw.eco === "number" ? bw.eco : 0,
    }));

    return {
      inningsLabel: inn.inning ?? scoreMeta?.inning ?? `Innings ${idx + 1}`,
      runs: typeof scoreMeta?.r === "number" ? scoreMeta.r : 0,
      wickets: typeof scoreMeta?.w === "number" ? scoreMeta.w : 0,
      overs: typeof scoreMeta?.o === "number" ? scoreMeta.o : 0,
      extras: typeof inn.extras?.r === "number" ? inn.extras.r : 0,
      batting,
      bowling,
    };
  });

  return {
    provider,
    externalMatchId: payload.id ?? externalMatchId,
    statusText: payload.status ?? "",
    innings,
    fetchedAt,
  };
}
