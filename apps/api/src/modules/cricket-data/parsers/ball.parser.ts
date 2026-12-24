import type { NormalizedBallEvent } from "../models/normalized-cricket-data.js";

interface RawBbbBall {
  inning?: number;
  over?: number;
  ball?: number;
  batsman?: { name?: string };
  bowler?: { name?: string };
  runs?: number;
  extras?: number;
  extraType?: string;
  penalty?: string;
  isWicket?: boolean;
  wicket?: boolean;
  commentary?: string;
  id?: string;
}

interface RawBbbPayload {
  bbb?: RawBbbBall[];
}

function normalizeExtraType(raw?: string): NormalizedBallEvent["extraType"] {
  const v = (raw ?? "").toLowerCase();
  if (v.includes("wide") || v === "wd") return "wide";
  if (v.includes("no") || v === "nb") return "no_ball";
  if (v.includes("leg") || v === "lb") return "leg_bye";
  if (v.includes("bye") || v === "b") return "bye";
  return "none";
}

export function parseCricApiBalls(raw: unknown): NormalizedBallEvent[] {
  if (!raw || typeof raw !== "object") return [];
  const payload = raw as RawBbbPayload;
  const list = Array.isArray(payload.bbb) ? payload.bbb : [];

  return list.map((b, idx) => {
    const extraType = normalizeExtraType(b.extraType ?? b.penalty);
    const isLegalDelivery = extraType !== "wide" && extraType !== "no_ball";
    const runsBatter = typeof b.runs === "number" ? b.runs : 0;
    const runsExtras = typeof b.extras === "number" ? b.extras : 0;
    const inningsNumber = typeof b.inning === "number" && b.inning > 0 ? b.inning : 1;
    const overNumber = typeof b.over === "number" && b.over >= 0 ? b.over + 1 : 1;
    const ballInOver = typeof b.ball === "number" && b.ball > 0 ? b.ball : 1;

    return {
      externalBallId: b.id ?? `${inningsNumber}-${overNumber}-${ballInOver}-${idx}`,
      inningsNumber,
      overNumber,
      ballInOver,
      isLegalDelivery,
      batterName: b.batsman?.name ?? "Unknown",
      bowlerName: b.bowler?.name ?? "Unknown",
      runsBatter,
      runsExtras,
      totalRuns: runsBatter + runsExtras,
      extraType,
      isWicket: Boolean(b.isWicket ?? b.wicket),
      commentary: typeof b.commentary === "string" && b.commentary.trim() ? b.commentary : null,
    };
  });
}
