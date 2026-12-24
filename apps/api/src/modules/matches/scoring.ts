import { PREDICTION_POINTS, type PredictionBucket } from "@krikbuzz/shared";

export type ExtraType = "none" | "wide" | "no_ball" | "bye" | "leg_bye";

export interface DeliveryInput {
  inningsNumber: 1 | 2;
  batterName: string;
  bowlerName: string;
  runsBatter: number;
  runsExtras: number;
  extraType: ExtraType;
  isWicket: boolean;
  wicketType?: string | null;
  dismissedBatter?: string | null;
}

export interface PersistedBall {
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
  extraType: ExtraType;
  isWicket: boolean;
  wicketType: string | null;
  dismissedBatter: string | null;
  commentary: string | null;
  commentaryStatus: string;
  createdAt: Date;
}

export function isLegalDelivery(extraType: ExtraType): boolean {
  return extraType !== "wide" && extraType !== "no_ball";
}

export function formatOversFromLegalBalls(legalBalls: number): string {
  const overs = Math.floor(legalBalls / 6);
  const balls = legalBalls % 6;
  return `${overs}.${balls}`;
}

export function calculateRunRate(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((runs * 6) / legalBalls).toFixed(2));
}

export function computeNextBallCoordinates(priorLegalBallsInInnings: number, extraType: ExtraType) {
  const legal = isLegalDelivery(extraType);
  const completedOvers = Math.floor(priorLegalBallsInInnings / 6);
  const overNumber = completedOvers + 1;
  const legalBallInOver = legal
    ? (priorLegalBallsInInnings % 6) + 1
    : priorLegalBallsInInnings % 6;
  return {
    overNumber,
    legalBallInOver,
    isLegalDelivery: legal,
  };
}

export function classifyRunBucket(runsInOver: number): PredictionBucket {
  if (runsInOver <= 5) return "0-5";
  if (runsInOver <= 10) return "6-10";
  return "11+";
}

const BUCKET_INDEX: Record<PredictionBucket, number> = {
  "0-5": 0,
  "6-10": 1,
  "11+": 2,
};

export function scorePredictionBucket(
  predicted: PredictionBucket,
  actual: PredictionBucket,
): 0 | 3 | 10 {
  const diff = Math.abs(BUCKET_INDEX[predicted] - BUCKET_INDEX[actual]);
  if (diff === 0) return PREDICTION_POINTS.EXACT;
  if (diff === 1) return PREDICTION_POINTS.ADJACENT;
  return PREDICTION_POINTS.MISS;
}

export interface DerivedInningsScore {
  inningsNumber: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  extras: { wides: number; noBalls: number; byes: number; legByes: number };
}

export function deriveInningsScore(
  inningsBalls: PersistedBall[],
  inningsNumber: number,
  cycleNumber?: number,
): DerivedInningsScore {
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const extras = { wides: 0, noBalls: 0, byes: 0, legByes: 0 };

  for (const ball of inningsBalls) {
    if (cycleNumber !== undefined && (ball.cycleNumber ?? 1) !== cycleNumber) continue;
    if (ball.inningsNumber !== inningsNumber) continue;
    runs += ball.totalRuns;
    if (ball.isWicket) wickets += 1;
    if (ball.isLegalDelivery) legalBalls += 1;
    if (ball.extraType === "wide") extras.wides += ball.runsExtras;
    if (ball.extraType === "no_ball") extras.noBalls += ball.runsExtras;
    if (ball.extraType === "bye") extras.byes += ball.runsExtras;
    if (ball.extraType === "leg_bye") extras.legByes += ball.runsExtras;
  }

  return {
    inningsNumber,
    runs,
    wickets,
    legalBalls,
    overs: formatOversFromLegalBalls(legalBalls),
    runRate: calculateRunRate(runs, legalBalls),
    extras,
  };
}

export function isInningsComplete(params: {
  inningsNumber: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  oversPerInnings: number;
  target: number | null;
}): { complete: boolean; reason: "all_out" | "overs_complete" | "target_reached" | null } {
  if (params.inningsNumber === 2 && params.target !== null && params.runs >= params.target) {
    return { complete: true, reason: "target_reached" };
  }
  if (params.wickets >= 10) {
    return { complete: true, reason: "all_out" };
  }
  if (params.legalBalls >= params.oversPerInnings * 6) {
    return { complete: true, reason: "overs_complete" };
  }
  return { complete: false, reason: null };
}

export function deriveTopScorer(allBalls: PersistedBall[]): { name: string; runs: number; balls: number } | null {
  const map = new Map<string, { runs: number; balls: number }>();
  for (const b of allBalls) {
    const entry = map.get(b.batterName) ?? { runs: 0, balls: 0 };
    entry.runs += b.runsBatter;
    if (b.extraType !== "wide") entry.balls += 1;
    map.set(b.batterName, entry);
  }
  let top: { name: string; runs: number; balls: number } | null = null;
  for (const [name, stat] of map.entries()) {
    if (!top || stat.runs > top.runs) {
      top = { name, runs: stat.runs, balls: stat.balls };
    }
  }
  return top;
}

export interface InningsSummaryFacts {
  cycleNumber: number;
  inningsNumber: number;
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
  topScorer: { name: string; runs: number; balls: number } | null;
  bestBowler: { name: string; wickets: number; runsConceded: number } | null;
  highestOver: { overNumber: number; runs: number; wickets: number } | null;
  totalWicketsEvents: number;
}

export function deriveInningsSummaryFacts(
  allBalls: PersistedBall[],
  cycleNumber: number,
  inningsNumber: number,
): InningsSummaryFacts {
  const filtered = allBalls.filter(
    (b) => (b.cycleNumber ?? 1) === cycleNumber && b.inningsNumber === inningsNumber,
  );
  const score = deriveInningsScore(filtered, inningsNumber, cycleNumber);
  const topScorer = deriveTopScorer(filtered);

  const bowlerMap = new Map<string, { wickets: number; runsConceded: number }>();
  const overMap = new Map<number, { runs: number; wickets: number }>();
  for (const b of filtered) {
    const bw = bowlerMap.get(b.bowlerName) ?? { wickets: 0, runsConceded: 0 };
    if (b.isWicket) bw.wickets += 1;
    if (b.extraType !== "bye" && b.extraType !== "leg_bye") bw.runsConceded += b.totalRuns;
    bowlerMap.set(b.bowlerName, bw);

    const ov = overMap.get(b.overNumber) ?? { runs: 0, wickets: 0 };
    ov.runs += b.totalRuns;
    if (b.isWicket) ov.wickets += 1;
    overMap.set(b.overNumber, ov);
  }

  let bestBowler: InningsSummaryFacts["bestBowler"] = null;
  for (const [name, stat] of bowlerMap.entries()) {
    if (
      !bestBowler ||
      stat.wickets > bestBowler.wickets ||
      (stat.wickets === bestBowler.wickets && stat.runsConceded < bestBowler.runsConceded)
    ) {
      bestBowler = { name, ...stat };
    }
  }

  let highestOver: InningsSummaryFacts["highestOver"] = null;
  for (const [overNumber, stat] of overMap.entries()) {
    if (!highestOver || stat.runs > highestOver.runs) {
      highestOver = { overNumber, ...stat };
    }
  }

  return {
    cycleNumber,
    inningsNumber,
    runs: score.runs,
    wickets: score.wickets,
    overs: score.overs,
    runRate: score.runRate,
    topScorer,
    bestBowler,
    highestOver,
    totalWicketsEvents: score.wickets,
  };
}
