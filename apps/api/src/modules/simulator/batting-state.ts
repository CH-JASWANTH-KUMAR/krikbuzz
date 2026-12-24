export type PitchEnd = "north" | "south";

export type SupportedDismissal =
  | "bowled"
  | "caught"
  | "lbw"
  | "stumped"
  | "hit_wicket"
  | "run_out";

export interface LineupPlayer {
  id: string;
  name: string;
  position: number;
}

export const DEMO_BATTING_LINEUP: readonly LineupPlayer[] = [
  { id: "p-01", name: "R. Menon", position: 1 },
  { id: "p-02", name: "S. Verma", position: 2 },
  { id: "p-03", name: "H. Gill", position: 3 },
  { id: "p-04", name: "A. Kapoor", position: 4 },
  { id: "p-05", name: "V. Sharma", position: 5 },
  { id: "p-06", name: "M. Khan", position: 6 },
  { id: "p-07", name: "P. Reddy", position: 7 },
  { id: "p-08", name: "A. Singh", position: 8 },
  { id: "p-09", name: "K. Das", position: 9 },
  { id: "p-10", name: "J. Rao", position: 10 },
  { id: "p-11", name: "N. Kumar", position: 11 },
] as const;

export const DEMO_BOWLERS: readonly { id: string; name: string }[] = [
  { id: "bw-01", name: "T. Iqbal" },
  { id: "bw-02", name: "M. Curran" },
  { id: "bw-03", name: "A. Reed" },
  { id: "bw-04", name: "V. Das" },
  { id: "bw-05", name: "R. Nair" },
] as const;

export interface BattingDeliveryInput {
  runsBatter: number;
  runsExtras: number;
  extraType: "none" | "wide" | "no_ball" | "bye" | "leg_bye";
  /** True when the ball hit directly reached the boundary rope (4 or 6) without running. */
  isBoundary?: boolean;
  /** Physical completed runs between the wickets (defaults inferred from runs/extras). */
  completedRuns?: number;
  isWicket: boolean;
  dismissalType?: SupportedDismissal | null;
  /** Optional explicit dismissed batter ID (required when dismissing non-striker via run_out). */
  dismissedBatterId?: string | null;
}

export interface InningsBattingState {
  battingLineup: readonly LineupPlayer[];
  /** Physical end currently holding each active batter (north | south). */
  ends: Record<PitchEnd, string | null>;
  /** End from which the current over is being bowled. */
  bowlingEnd: PitchEnd;
  nextBatterIndex: number;
  dismissedBatterIds: string[];
  legalBallsInCurrentOver: number;
  lastBowlerId: string | null;
  bowlerOversCompleted: Record<string, number>;
}

function oppositeEnd(end: PitchEnd): PitchEnd {
  return end === "north" ? "south" : "north";
}

export function createInitialInningsBattingState(
  lineup: readonly LineupPlayer[] = DEMO_BATTING_LINEUP,
): InningsBattingState {
  if (lineup.length < 2) {
    throw new Error("Batting lineup must contain at least 2 players.");
  }
  return {
    battingLineup: lineup,
    // Bowler bowls from the south end; striker stands at north, non-striker at south.
    bowlingEnd: "south",
    ends: {
      north: lineup[0]!.id,
      south: lineup[1]!.id,
    },
    nextBatterIndex: 2,
    dismissedBatterIds: [],
    legalBallsInCurrentOver: 0,
    lastBowlerId: null,
    bowlerOversCompleted: {},
  };
}

export function getStrikerId(state: InningsBattingState): string | null {
  return state.ends[oppositeEnd(state.bowlingEnd)];
}

export function getNonStrikerId(state: InningsBattingState): string | null {
  return state.ends[state.bowlingEnd];
}

export function getActiveBatterIds(state: InningsBattingState): string[] {
  const ids: string[] = [];
  const striker = getStrikerId(state);
  const nonStriker = getNonStrikerId(state);
  if (striker) ids.push(striker);
  if (nonStriker && nonStriker !== striker) ids.push(nonStriker);
  return ids;
}

export function getPlayerById(
  state: InningsBattingState,
  playerId: string | null,
): LineupPlayer | null {
  if (!playerId) return null;
  return state.battingLineup.find((p) => p.id === playerId) ?? null;
}

/**
 * Selects the next eligible bowler respecting T20 rules:
 * - No bowler bowls consecutive overs.
 * - Maximum 4 overs per bowler in a 20-over T20 innings.
 */
export function selectNextBowler(
  state: InningsBattingState,
  bowlers: readonly { id: string; name: string }[] = DEMO_BOWLERS,
  maxOversPerBowler = 4,
): { id: string; name: string } {
  const eligible = bowlers.filter(
    (b) =>
      b.id !== state.lastBowlerId &&
      (state.bowlerOversCompleted[b.id] ?? 0) < maxOversPerBowler,
  );
  if (eligible.length > 0) {
    // Prefer bowler with fewest overs completed so load is balanced naturally.
    return [...eligible].sort(
      (a, b) =>
        (state.bowlerOversCompleted[a.id] ?? 0) - (state.bowlerOversCompleted[b.id] ?? 0),
    )[0]!;
  }
  const fallback = bowlers.find((b) => b.id !== state.lastBowlerId) ?? bowlers[0]!;
  return fallback;
}

/**
 * Applies a single delivery to the physical-end batting state (MCC Laws 17 & 18).
 * Guarantees:
 * - At most 2 active batters at the crease at all times.
 * - New batters enter ONLY after a valid dismissal.
 * - Ordinary boundaries (4/6) do NOT exchange ends.
 * - End-of-over bowling end flips cleanly with no double-swap bug.
 */
export function applyDeliveryToBattingState(
  prev: InningsBattingState,
  input: BattingDeliveryInput,
  bowlerId?: string,
): {
  state: InningsBattingState;
  strikerBefore: LineupPlayer | null;
  dismissedBatter: LineupPlayer | null;
  isLegalDelivery: boolean;
  overCompleted: boolean;
} {
  const strikerEnd = oppositeEnd(prev.bowlingEnd);
  const nonStrikerEnd = prev.bowlingEnd;
  const strikerId = prev.ends[strikerEnd];
  const strikerBefore = getPlayerById(prev, strikerId);

  const nextEnds: Record<PitchEnd, string | null> = { ...prev.ends };
  const nextDismissed = [...prev.dismissedBatterIds];
  let nextBatterIndex = prev.nextBatterIndex;
  let dismissedBatter: LineupPlayer | null = null;

  const isLegalDelivery = input.extraType !== "wide" && input.extraType !== "no_ball";

  // Infer actual physical completed runs between the wickets.
  const isBoundary =
    input.isBoundary ??
    (input.extraType === "none" && (input.runsBatter === 4 || input.runsBatter === 6));
  const completedRuns =
    input.completedRuns !== undefined
      ? input.completedRuns
      : isBoundary
        ? 0
        : input.extraType === "wide" || input.extraType === "no_ball"
          ? Math.max(0, input.runsExtras - 1) + input.runsBatter
          : input.extraType === "bye" || input.extraType === "leg_bye"
            ? input.runsExtras
            : input.runsBatter;

  // Step 1: Exchange physical ends on odd completed runs.
  if (completedRuns % 2 === 1) {
    const tmp = nextEnds.north;
    nextEnds.north = nextEnds.south;
    nextEnds.south = tmp;
  }

  // Step 2: Process valid dismissal (reject impossible dismissals on a no-ball).
  const isNoBallIllegalDismissal =
    input.extraType === "no_ball" &&
    input.dismissalType !== undefined &&
    input.dismissalType !== null &&
    input.dismissalType !== "run_out";

  if (input.isWicket && !isNoBallIllegalDismissal) {
    const targetDismissedId =
      input.dismissalType === "run_out" && input.dismissedBatterId
        ? input.dismissedBatterId
        : strikerId;

    if (targetDismissedId && !nextDismissed.includes(targetDismissedId)) {
      const vacatedEnd: PitchEnd | null =
        nextEnds.north === targetDismissedId
          ? "north"
          : nextEnds.south === targetDismissedId
            ? "south"
            : null;

      if (vacatedEnd) {
        dismissedBatter = getPlayerById(prev, targetDismissedId);
        nextDismissed.push(targetDismissedId);

        // Bring in the next eligible unused batter from the fixed 11-player lineup.
        const incoming =
          nextBatterIndex < prev.battingLineup.length
            ? prev.battingLineup[nextBatterIndex]!
            : null;
        if (incoming) {
          nextEnds[vacatedEnd] = incoming.id;
          nextBatterIndex += 1;
        } else {
          nextEnds[vacatedEnd] = null;
        }
      }
    }
  }

  // Step 3: Advance legal-ball count and flip bowling end at end of over (MCC Law 17).
  const nextBowlerOvers = { ...prev.bowlerOversCompleted };
  let legalBallsInCurrentOver = prev.legalBallsInCurrentOver;
  let bowlingEnd: PitchEnd = prev.bowlingEnd;
  let lastBowlerId = prev.lastBowlerId;
  let overCompleted = false;

  if (isLegalDelivery) {
    legalBallsInCurrentOver += 1;
    if (legalBallsInCurrentOver >= 6) {
      overCompleted = true;
      legalBallsInCurrentOver = 0;
      bowlingEnd = oppositeEnd(prev.bowlingEnd);
      if (bowlerId) {
        lastBowlerId = bowlerId;
        nextBowlerOvers[bowlerId] = (nextBowlerOvers[bowlerId] ?? 0) + 1;
      }
    }
  }

  // Defensive safety check: active ends can never hold the same player twice.
  if (nextEnds.north && nextEnds.north === nextEnds.south) {
    nextEnds[nonStrikerEnd] = null;
  }

  return {
    state: {
      battingLineup: prev.battingLineup,
      ends: nextEnds,
      bowlingEnd,
      nextBatterIndex,
      dismissedBatterIds: nextDismissed,
      legalBallsInCurrentOver,
      lastBowlerId,
      bowlerOversCompleted: nextBowlerOvers,
    },
    strikerBefore,
    dismissedBatter,
    isLegalDelivery,
    overCompleted,
  };
}
