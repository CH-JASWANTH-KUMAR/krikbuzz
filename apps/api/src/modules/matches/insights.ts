import type { PersistedBall } from "./scoring.js";

export interface CatchUpMoment {
  seq: number;
  inningsNumber: number;
  overLabel: string;
  type: "wicket" | "six" | "four" | "innings_break";
  batter: string;
  bowler: string;
  runs: number;
  summary: string;
}

export interface CatchUpOverSummary {
  inningsNumber: number;
  overNumber: number;
  runs: number;
  wickets: number;
  legalBalls: number;
}

export interface CatchUpSummary {
  matchId: string;
  sinceSeq: number;
  latestSeq: number;
  cycleNumber: number;
  missedBalls: number;
  runs: number;
  wickets: number;
  fours: number;
  sixes: number;
  dotBalls: number;
  dataAvailable: boolean;
  keyMoments: CatchUpMoment[];
  overSummaries: CatchUpOverSummary[];
}

export interface AskEvidenceItem {
  type: "score" | "run_rate" | "wicket" | "batter" | "bowler" | "toss" | "venue" | "ball";
  label: string;
  value: string;
  source: "persisted_balls" | "provider_aggregate" | "match_metadata";
  matchId: string;
  innings?: number;
  over?: number;
  seq?: number;
}

function formatOverBall(ball: PersistedBall): string {
  return `${Math.max(0, ball.overNumber - 1)}.${ball.legalBallInOver}`;
}

export function buildCatchUpSummary(
  matchId: string,
  balls: PersistedBall[],
  sinceSeq: number,
  cycleNumber = 1,
): CatchUpSummary {
  const cycleBalls = balls
    .filter((b) => (b.cycleNumber ?? 1) === cycleNumber)
    .sort((a, b) => a.seq - b.seq);

  if (cycleBalls.length === 0) {
    return {
      matchId,
      sinceSeq,
      latestSeq: sinceSeq,
      cycleNumber,
      missedBalls: 0,
      runs: 0,
      wickets: 0,
      fours: 0,
      sixes: 0,
      dotBalls: 0,
      dataAvailable: false,
      keyMoments: [],
      overSummaries: [],
    };
  }

  const latestSeq = cycleBalls[cycleBalls.length - 1]!.seq;
  const missed = cycleBalls.filter((b) => b.seq > sinceSeq);

  let runs = 0;
  let wickets = 0;
  let fours = 0;
  let sixes = 0;
  let dotBalls = 0;
  const keyMoments: CatchUpMoment[] = [];
  const overMap = new Map<string, CatchUpOverSummary>();

  for (const ball of missed) {
    runs += ball.totalRuns;
    if (ball.isWicket) wickets += 1;
    if (ball.runsBatter === 4) fours += 1;
    if (ball.runsBatter === 6) sixes += 1;
    if (ball.isLegalDelivery && ball.totalRuns === 0 && !ball.isWicket) dotBalls += 1;

    const overKey = `${ball.inningsNumber}:${ball.overNumber}`;
    const existing = overMap.get(overKey) ?? {
      inningsNumber: ball.inningsNumber,
      overNumber: ball.overNumber,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
    };
    existing.runs += ball.totalRuns;
    if (ball.isWicket) existing.wickets += 1;
    if (ball.isLegalDelivery) existing.legalBalls += 1;
    overMap.set(overKey, existing);

    if (ball.isWicket) {
      keyMoments.push({
        seq: ball.seq,
        inningsNumber: ball.inningsNumber,
        overLabel: formatOverBall(ball),
        type: "wicket",
        batter: ball.batterName,
        bowler: ball.bowlerName,
        runs: ball.totalRuns,
        summary: `WICKET: ${ball.batterName} dismissed by ${ball.bowlerName}`,
      });
    } else if (ball.runsBatter === 6) {
      keyMoments.push({
        seq: ball.seq,
        inningsNumber: ball.inningsNumber,
        overLabel: formatOverBall(ball),
        type: "six",
        batter: ball.batterName,
        bowler: ball.bowlerName,
        runs: ball.totalRuns,
        summary: `SIX: ${ball.batterName} hits ${ball.bowlerName} for 6`,
      });
    } else if (ball.runsBatter === 4) {
      keyMoments.push({
        seq: ball.seq,
        inningsNumber: ball.inningsNumber,
        overLabel: formatOverBall(ball),
        type: "four",
        batter: ball.batterName,
        bowler: ball.bowlerName,
        runs: ball.totalRuns,
        summary: `FOUR: ${ball.batterName} finds the boundary off ${ball.bowlerName}`,
      });
    }
  }

  return {
    matchId,
    sinceSeq,
    latestSeq,
    cycleNumber,
    missedBalls: missed.length,
    runs,
    wickets,
    fours,
    sixes,
    dotBalls,
    dataAvailable: true,
    keyMoments,
    overSummaries: [...overMap.values()].sort(
      (a, b) => a.inningsNumber - b.inningsNumber || a.overNumber - b.overNumber,
    ),
  };
}

export function buildAskEvidence(
  question: string,
  balls: PersistedBall[],
  match: {
    id: string;
    source: string;
    currentInnings: number;
    cycleNumber: number;
    target: number | null;
    tossSummary: string | null;
    venue: string;
    scores: Array<{ inningsLabel: string; runs: number; wickets: number; overs: number }>;
  },
): AskEvidenceItem[] {
  const q = question.toLowerCase();
  const evidence: AskEvidenceItem[] = [];
  const cycleBalls = balls.filter((b) => (b.cycleNumber ?? 1) === match.cycleNumber);
  const innBalls = cycleBalls.filter((b) => b.inningsNumber === match.currentInnings);

  if (innBalls.length > 0) {
    const runs = innBalls.reduce((s, b) => s + b.totalRuns, 0);
    const wickets = innBalls.filter((b) => b.isWicket).length;
    const legal = innBalls.filter((b) => b.isLegalDelivery).length;
    const crr = legal > 0 ? ((runs / legal) * 6).toFixed(2) : "0.00";
    const latest = innBalls[innBalls.length - 1]!;

    evidence.push({
      type: "score",
      label: `Innings ${match.currentInnings} score`,
      value: `${runs}/${wickets} (${Math.floor(legal / 6)}.${legal % 6} ov)`,
      source: "persisted_balls",
      matchId: match.id,
      innings: match.currentInnings,
      seq: latest.seq,
    });

    if (q.includes("rate") || q.includes("pressure") || q.includes("target") || q.includes("need")) {
      evidence.push({
        type: "run_rate",
        label: "Current run rate",
        value: `${crr} rpo`,
        source: "persisted_balls",
        matchId: match.id,
        innings: match.currentInnings,
        seq: latest.seq,
      });
      if (match.target && match.currentInnings === 2) {
        const remBalls = Math.max(0, 120 - legal);
        const need = Math.max(0, match.target - runs);
        const rrr = remBalls > 0 ? ((need / remBalls) * 6).toFixed(2) : "-";
        evidence.push({
          type: "run_rate",
          label: "Required run rate",
          value: `${rrr} rpo (${need} off ${remBalls} balls)`,
          source: "persisted_balls",
          matchId: match.id,
          innings: 2,
          seq: latest.seq,
        });
      }
    }

    if (q.includes("wicket") || q.includes("pressure")) {
      const recentWkts = innBalls.filter((b) => b.isWicket).slice(-3);
      for (const w of recentWkts) {
        evidence.push({
          type: "wicket",
          label: `Wicket at ${formatOverBall(w)} ov`,
          value: `${w.batterName} out (b ${w.bowlerName})`,
          source: "persisted_balls",
          matchId: match.id,
          innings: w.inningsNumber,
          over: w.overNumber,
          seq: w.seq,
        });
      }
    }

    if (q.includes("top") || q.includes("scorer") || q.includes("batter")) {
      const map = new Map<string, { runs: number; balls: number }>();
      for (const b of cycleBalls) {
        const cur = map.get(b.batterName) ?? { runs: 0, balls: 0 };
        cur.runs += b.runsBatter;
        if (b.extraType !== "wide") cur.balls += 1;
        map.set(b.batterName, cur);
      }
      const top = [...map.entries()].sort((a, b) => b[1].runs - a[1].runs)[0];
      if (top) {
        evidence.push({
          type: "batter",
          label: "Top recorded batter",
          value: `${top[0]}: ${top[1].runs} (${top[1].balls})`,
          source: "persisted_balls",
          matchId: match.id,
        });
      }
    }
  } else if (match.scores.length > 0) {
    for (const s of match.scores.slice(0, 2)) {
      evidence.push({
        type: "score",
        label: s.inningsLabel,
        value: `${s.runs}/${s.wickets} (${s.overs} ov)`,
        source: "provider_aggregate",
        matchId: match.id,
      });
    }
  }

  if (q.includes("toss") && match.tossSummary) {
    evidence.push({
      type: "toss",
      label: "Toss",
      value: match.tossSummary,
      source: "match_metadata",
      matchId: match.id,
    });
  }
  if (q.includes("venue") || q.includes("where") || q.includes("stadium")) {
    evidence.push({
      type: "venue",
      label: "Venue",
      value: match.venue,
      source: "match_metadata",
      matchId: match.id,
    });
  }

  return evidence.slice(0, 6);
}
