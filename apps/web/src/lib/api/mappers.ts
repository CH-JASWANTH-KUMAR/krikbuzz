import type { BallEventType } from "@krikbuzz/shared";
import { formatOvers } from "@/lib/formatters/cricket";
import type {
  BallRecord,
  BattingRow,
  BowlingRow,
  InningsSummary,
  MatchDetail,
} from "@/lib/mocks/types";
import type { ApiBallRecord, ApiMatchRecord } from "./types";

function mapEventType(ball: ApiBallRecord): { eventType: BallEventType; label: string } {
  if (ball.isWicket) return { eventType: "wicket", label: "W" };
  if (ball.extraType === "wide") return { eventType: "wide", label: "WD" };
  if (ball.extraType === "no_ball") return { eventType: "no_ball", label: "NB" };
  if (ball.extraType === "bye") return { eventType: "bye", label: `${ball.runsExtras}B` };
  if (ball.extraType === "leg_bye") return { eventType: "leg_bye", label: `${ball.runsExtras}LB` };
  if (ball.runsBatter === 6) return { eventType: "six", label: "6" };
  if (ball.runsBatter === 4) return { eventType: "four", label: "4" };
  if (ball.runsBatter === 3) return { eventType: "triple", label: "3" };
  if (ball.runsBatter === 2) return { eventType: "double", label: "2" };
  if (ball.runsBatter === 1) return { eventType: "single", label: "1" };
  return { eventType: "dot", label: "•" };
}

export function mapApiBallToUiBall(ball: ApiBallRecord): BallRecord {
  const { eventType, label } = mapEventType(ball);
  const overPrefix = Math.max(0, ball.overNumber - 1);
  const fallbackCommentary = ball.isWicket
    ? `Wicket! ${ball.bowlerName} dismisses ${ball.dismissedBatter ?? ball.batterName}.`
    : ball.extraType === "wide"
      ? `Wide ball from ${ball.bowlerName} (${ball.totalRuns} extra).`
      : ball.extraType === "no_ball"
        ? `No-ball from ${ball.bowlerName} (${ball.totalRuns} runs).`
        : `${ball.bowlerName} to ${ball.batterName}: ${ball.totalRuns} run${ball.totalRuns === 1 ? "" : "s"}.`;

  return {
    seq: ball.seq,
    innings: ball.inningsNumber === 2 ? 2 : 1,
    overLabel: `${overPrefix}.${ball.legalBallInOver}`,
    overNumber: ball.overNumber,
    runs: ball.totalRuns,
    eventType,
    label,
    isWicket: ball.isWicket,
    isBoundary: ball.runsBatter === 4 || ball.runsBatter === 6,
    batter: ball.batterName,
    bowler: ball.bowlerName,
    commentary: ball.commentary ?? fallbackCommentary,
    isAiGenerated: Boolean(ball.commentary),
    timestamp: ball.createdAt,
  };
}

function buildInningsSummary(
  match: ApiMatchRecord,
  inningsNumber: 1 | 2,
  allBalls: ApiBallRecord[],
): InningsSummary {
  const innBalls = allBalls.filter((b) => b.inningsNumber === inningsNumber);
  const battingTeamName = inningsNumber === 1 ? match.teamAName : match.teamBName;
  const battingTeamCode = inningsNumber === 1 ? match.teamACode : match.teamBCode;

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const extras = { wides: 0, noBalls: 0, byes: 0, legByes: 0 };
  const battersMap = new Map<string, BattingRow>();
  const bowlersMap = new Map<string, BowlingRow>();
  const fallOfWickets: InningsSummary["fallOfWickets"] = [];

  for (const ball of innBalls) {
    runs += ball.totalRuns;
    if (ball.isLegalDelivery) legalBalls += 1;
    if (ball.extraType === "wide") extras.wides += ball.runsExtras;
    if (ball.extraType === "no_ball") extras.noBalls += ball.runsExtras;
    if (ball.extraType === "bye") extras.byes += ball.runsExtras;
    if (ball.extraType === "leg_bye") extras.legByes += ball.runsExtras;

    const batter = battersMap.get(ball.batterName) ?? {
      id: `bat-${inningsNumber}-${ball.batterName}`,
      name: ball.batterName,
      dismissal: "not out",
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
    };
    batter.runs += ball.runsBatter;
    if (ball.extraType !== "wide") batter.balls += 1;
    if (ball.runsBatter === 4) batter.fours += 1;
    if (ball.runsBatter === 6) batter.sixes += 1;
    if (ball.isWicket) {
      wickets += 1;
      batter.isOut = true;
      batter.dismissal = ball.wicketType ?? "out";
      fallOfWickets.push({
        wicket: wickets,
        score: runs,
        over: formatOvers(legalBalls),
        batter: ball.dismissedBatter ?? ball.batterName,
      });
    }
    battersMap.set(ball.batterName, batter);

    const bowler = bowlersMap.get(ball.bowlerName) ?? {
      id: `bowl-${inningsNumber}-${ball.bowlerName}`,
      name: ball.bowlerName,
      legalBalls: 0,
      maidens: 0,
      runs: 0,
      wickets: 0,
      isCurrent: false,
    };
    if (ball.isLegalDelivery) bowler.legalBalls += 1;
    if (ball.extraType !== "bye" && ball.extraType !== "leg_bye") {
      bowler.runs += ball.totalRuns;
    }
    if (ball.isWicket) bowler.wickets += 1;
    bowlersMap.set(ball.bowlerName, bowler);
  }

  const lastBall = innBalls[innBalls.length - 1];
  if (lastBall) {
    const curBowler = bowlersMap.get(lastBall.bowlerName);
    if (curBowler) curBowler.isCurrent = true;
    const curBatter = battersMap.get(lastBall.batterName);
    if (curBatter && !curBatter.isOut) curBatter.onStrike = true;
  }

  return {
    number: inningsNumber,
    teamCode: battingTeamCode,
    teamName: battingTeamName,
    runs,
    wickets,
    legalBalls,
    extras,
    batting: [...battersMap.values()],
    bowling: [...bowlersMap.values()],
    fallOfWickets,
  };
}

export function buildMatchDetailFromApi(
  match: ApiMatchRecord,
  apiBalls: ApiBallRecord[],
): MatchDetail {
  const ordered = [...apiBalls].sort((a, b) => a.seq - b.seq);
  const currentInnings: 1 | 2 = match.currentInnings === 2 ? 2 : 1;
  const inn1 = buildInningsSummary(match, 1, ordered);
  const inn2 =
    currentInnings === 2 || ordered.some((b) => b.inningsNumber === 2)
      ? buildInningsSummary(match, 2, ordered)
      : null;

  const uiBallsDesc = [...ordered].reverse().map(mapApiBallToUiBall);
  const latestBall = ordered[ordered.length - 1];
  const currentOverNumber = latestBall?.overNumber ?? 1;
  const currentOverBalls = ordered
    .filter((b) => b.inningsNumber === currentInnings && b.overNumber === currentOverNumber)
    .map(mapApiBallToUiBall);

  const activeScore = inn2 && currentInnings === 2 ? inn2 : inn1;
  const statusNote =
    match.status === "live"
      ? match.target
        ? `${activeScore.teamName} need ${Math.max(0, match.target - activeScore.runs)} runs`
        : `${activeScore.teamName} batting · ${activeScore.runs}/${activeScore.wickets} (${formatOvers(activeScore.legalBalls)} ov)`
      : match.status;

  return {
    id: match.id,
    isSampleData: true, // field kept for MatchDetail interface compatibility
    series: match.series,
    venue: match.venue,
    format: "T20",
    status: match.status,
    scheduledAt: new Date().toISOString(),
    tossSummary: match.tossSummary,
    statusNote,
    teamA: {
      id: match.teamACode.toLowerCase(),
      name: match.teamAName,
      shortCode: match.teamACode,
      accentTone: "subtle",
    },
    teamB: {
      id: match.teamBCode.toLowerCase(),
      name: match.teamBName,
      shortCode: match.teamBCode,
      accentTone: "primary",
    },
    currentInnings,
    target: match.target ?? undefined,
    partnership: { runs: 0, balls: 0 },
    latestSeq: latestBall?.seq ?? 0,
    innings: inn2 ? [inn1, inn2] : [inn1],
    currentOverBalls,
    recentBalls: uiBallsDesc,
  };
}
