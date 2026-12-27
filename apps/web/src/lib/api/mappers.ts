import type { BallEventType } from "@krikbuzz/shared";
import { formatOvers } from "@/lib/formatters/cricket";
import type {
  BallRecord,
  BattingRow,
  BowlingRow,
  InningsSummary,
  MatchDetail,
} from "@/lib/mocks/types";
import type { ApiBallRecord, ApiMatchRecord, ApiProviderScoreLine } from "./types";

/**
 * Converts cricket overs notation (e.g. 11.5 = 11 overs, 5 balls) to exact legal balls.
 * Never treats overs as decimal arithmetic.
 */
export function cricketOversToLegalBalls(overs: number): number {
  if (!Number.isFinite(overs) || overs <= 0) return 0;
  const wholeOvers = Math.floor(overs);
  const rawBalls = Math.round((overs - wholeOvers) * 10);
  const legalInOver = Math.min(Math.max(rawBalls, 0), 5);
  return wholeOvers * 6 + legalInOver;
}

function resolveTeamForInnings(
  match: ApiMatchRecord,
  score: ApiProviderScoreLine,
  fallbackIndex: number,
): { name: string; code: string } {
  const label = score.inningsLabel.toLowerCase();
  const a = match.teamAName.toLowerCase();
  const b = match.teamBName.toLowerCase();
  const matchesA = label.includes(a);
  const matchesB = label.includes(b);
  if (matchesA && !matchesB) return { name: match.teamAName, code: match.teamACode };
  if (matchesB && !matchesA) return { name: match.teamBName, code: match.teamBCode };
  return fallbackIndex === 0
    ? { name: match.teamAName, code: match.teamACode }
    : { name: match.teamBName, code: match.teamBCode };
}

function normalizeMatchFormat(raw?: string): MatchDetail["format"] {
  const v = (raw ?? "T20").toUpperCase();
  if (v === "ODI" || v === "TEST" || v === "T20") return v;
  return "T20";
}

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
    isAiGenerated: ball.commentaryStatus === "ready" && Boolean(ball.commentary),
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
  const battersMap = new Map<string, BattingRow & { battingPosition: number }>();
  const bowlersMap = new Map<string, BowlingRow>();
  const fallOfWickets: InningsSummary["fallOfWickets"] = [];
  let nextBattingPosition = 1;

  for (const ball of innBalls) {
    runs += ball.totalRuns;
    if (ball.isLegalDelivery) legalBalls += 1;
    if (ball.extraType === "wide") extras.wides += ball.runsExtras;
    if (ball.extraType === "no_ball") extras.noBalls += ball.runsExtras;
    if (ball.extraType === "bye") extras.byes += ball.runsExtras;
    if (ball.extraType === "leg_bye") extras.legByes += ball.runsExtras;

    const existingBatter = battersMap.get(ball.batterName);
    const batter = existingBatter ?? {
      id: `bat-${inningsNumber}-${ball.batterName}`,
      name: ball.batterName,
      dismissal: "not out",
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      battingPosition: nextBattingPosition++,
    };
    batter.runs += ball.runsBatter;
    if (ball.extraType !== "wide") batter.balls += 1;
    if (ball.runsBatter === 4) batter.fours += 1;
    if (ball.runsBatter === 6) batter.sixes += 1;
    if (ball.isWicket) {
      wickets += 1;
      const dismissedName = ball.dismissedBatter ?? ball.batterName;
      if (dismissedName === ball.batterName) {
        batter.isOut = true;
        batter.dismissal = ball.wicketType ?? "out";
      } else {
        const other = battersMap.get(dismissedName);
        if (other) {
          other.isOut = true;
          other.dismissal = ball.wicketType ?? "run_out";
          battersMap.set(dismissedName, other);
        }
      }
      fallOfWickets.push({
        wicket: wickets,
        score: runs,
        over: formatOvers(legalBalls),
        batter: dismissedName,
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
    // Strictly preserve original batting entry order (never sort by runs, dismissal, or striker status).
    batting: [...battersMap.values()]
      .sort((a, b) => a.battingPosition - b.battingPosition)
      .map((entry) => {
        const row: BattingRow = {
          id: entry.id,
          name: entry.name,
          dismissal: entry.dismissal,
          runs: entry.runs,
          balls: entry.balls,
          fours: entry.fours,
          sixes: entry.sixes,
          isOut: entry.isOut,
          ...(entry.onStrike ? { onStrike: true } : {}),
        };
        return row;
      }),
    bowling: [...bowlersMap.values()],
    fallOfWickets,
  };
}

export function buildMatchDetailFromApi(
  match: ApiMatchRecord,
  apiBalls: ApiBallRecord[],
): MatchDetail {
  const isProvider = match.source === "provider_live";

  // Explicit source-aware path: provider_live matches use persisted provider scores_json,
  // NEVER deriving scores from the empty simulator `balls` table.
  if (isProvider) {
    const providerScores = match.scores ?? [];
    const providerInnings: InningsSummary[] = providerScores.map((s, idx) => {
      const team = resolveTeamForInnings(match, s, idx);
      return {
        number: idx === 1 ? 2 : 1,
        teamCode: team.code,
        teamName: team.name,
        runs: s.runs,
        wickets: s.wickets,
        legalBalls: cricketOversToLegalBalls(s.overs),
        extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
        batting: [],
        bowling: [],
        fallOfWickets: [],
      };
    });

    const fallbackInnings: InningsSummary[] = [
      {
        number: 1,
        teamCode: match.teamACode,
        teamName: match.teamAName,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
        batting: [],
        bowling: [],
        fallOfWickets: [],
      },
    ];

    const finalInnings = providerInnings.length > 0 ? providerInnings : fallbackInnings;
    const latestInnings = finalInnings[finalInnings.length - 1]!;
    const currentInnings: 1 | 2 = finalInnings.length >= 2 ? 2 : 1;
    const statusNote =
      match.statusText ||
      (providerScores.length > 0
        ? `${latestInnings.teamName} · ${latestInnings.runs}/${latestInnings.wickets} (${formatOvers(latestInnings.legalBalls)} ov)`
        : "Score unavailable from provider feed");

    return {
      id: match.id,
      isSampleData: false,
      series: match.series,
      venue: match.venue,
      format: normalizeMatchFormat(match.format),
      status: match.status,
      scheduledAt: match.scheduledAt ?? match.lastSyncedAt ?? new Date().toISOString(),
      tossSummary: match.tossSummary || match.statusText || "Toss details unavailable",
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
      latestSeq: 0,
      innings: finalInnings,
      currentOverBalls: [],
      recentBalls: [],
    };
  }

  // Filter strictly to the active match cycle so historical cycles retained in PostgreSQL
  // for lossless replay NEVER leak into the active scoreboard, wickets, overs, or predictions.
  const activeCycle = match.cycleNumber ?? 1;
  const cycleBalls = apiBalls.filter((b) => (b.cycleNumber ?? 1) === activeCycle);
  const ordered = [...cycleBalls].sort((a, b) => a.seq - b.seq);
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

  // Compute current partnership strictly from deliveries since the last wicket in active innings.
  const activeInnBalls = ordered.filter((b) => b.inningsNumber === currentInnings);
  let lastWicketIdx = -1;
  for (let i = activeInnBalls.length - 1; i >= 0; i -= 1) {
    if (activeInnBalls[i]!.isWicket) {
      lastWicketIdx = i;
      break;
    }
  }
  const partnershipBalls = activeInnBalls.slice(lastWicketIdx + 1);
  const partnership = {
    runs: partnershipBalls.reduce((sum, b) => sum + b.totalRuns, 0),
    balls: partnershipBalls.filter((b) => b.extraType !== "wide").length,
  };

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
    partnership,
    latestSeq: latestBall?.seq ?? 0,
    innings: inn2 ? [inn1, inn2] : [inn1],
    currentOverBalls,
    recentBalls: uiBallsDesc,
  };
}
