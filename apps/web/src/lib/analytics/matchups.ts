import type { BallRecord } from "@/lib/mocks/types";

export interface MatchupStats {
  batter: string;
  bowler: string;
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
}

const MIN_SAMPLE_BALLS = 3;

/**
 * Exact batter-vs-bowler cricket matchup calculation from persisted deliveries:
 * - Excludes wides from balls faced.
 * - Counts batter runs separately from team extras.
 * - Credits dismissals only for non-run-out wickets.
 */
export function computeMatchup(
  balls: BallRecord[],
  batter: string,
  bowler: string,
): MatchupStats {
  const relevant = balls.filter((b) => b.batter === batter && b.bowler === bowler);
  let ballsFaced = 0;
  let runs = 0;
  let fours = 0;
  let sixes = 0;
  let dotBalls = 0;
  let dismissals = 0;

  for (const ball of relevant) {
    const isWide = ball.eventType === "wide";
    const isNoBall = ball.eventType === "no_ball";
    if (!isWide) ballsFaced += 1;
    const batterRuns = isWide || isNoBall ? 0 : ball.runs;
    runs += batterRuns;
    if (ball.eventType === "four") fours += 1;
    if (ball.eventType === "six") sixes += 1;
    if (!isWide && batterRuns === 0 && !ball.isWicket) dotBalls += 1;
    if (ball.isWicket && !/run out/i.test(ball.commentary ?? "")) {
      dismissals += 1;
    }
  }

  return {
    batter,
    bowler,
    ballsFaced,
    runs,
    fours,
    sixes,
    dotBalls,
    dismissals,
    strikeRate: ballsFaced > 0 ? Number(((runs / ballsFaced) * 100).toFixed(1)) : 0,
    dotBallPct: ballsFaced > 0 ? Number(((dotBalls / ballsFaced) * 100).toFixed(1)) : 0,
    boundaryPct: ballsFaced > 0 ? Number((((fours + sixes) / ballsFaced) * 100).toFixed(1)) : 0,
    insufficientSample: ballsFaced < MIN_SAMPLE_BALLS,
  };
}

export function listMatchupParticipants(balls: BallRecord[]): {
  batters: string[];
  bowlers: string[];
} {
  const batters = [...new Set(balls.map((b) => b.batter).filter(Boolean))].sort();
  const bowlers = [...new Set(balls.map((b) => b.bowler).filter(Boolean))].sort();
  return { batters, bowlers };
}
