import { GoogleGenAI } from "@google/genai";
import {
  computeRunRateFromOvers,
  oversToLegalBalls,
} from "../cricket-data/parsers/scorecard.parser.js";
import type {
  NormalizedMatchScorecard,
  NormalizedScoreLine,
} from "../cricket-data/models/normalized-cricket-data.js";
import {
  deriveInningsScore,
  deriveInningsSummaryFacts,
  deriveTopScorer,
  type InningsSummaryFacts,
  type PersistedBall,
} from "../matches/scoring.js";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

/**
 * Grounded deterministic one-line ball commentary used when Gemini commentary is
 * disabled by budget policy or unavailable due to quota/circuit breaker.
 */
export function buildDeterministicBallCommentary(ball: PersistedBall): string {
  const over = `${ball.overNumber}.${ball.legalBallInOver}`;
  if (ball.isWicket) {
    return `${over}: WICKET! ${ball.bowlerName} dismisses ${ball.batterName} (${ball.wicketType ?? "out"}).`;
  }
  if (ball.extraType === "wide") {
    return `${over}: ${ball.bowlerName} to ${ball.batterName}, wide ball (${ball.totalRuns} run${ball.totalRuns === 1 ? "" : "s"}).`;
  }
  if (ball.extraType === "no_ball") {
    return `${over}: ${ball.bowlerName} to ${ball.batterName}, no-ball (${ball.totalRuns} run${ball.totalRuns === 1 ? "" : "s"}).`;
  }
  if (ball.runsBatter === 6) {
    return `${over}: SIX! ${ball.batterName} launches ${ball.bowlerName} over the boundary.`;
  }
  if (ball.runsBatter === 4) {
    return `${over}: FOUR! ${ball.batterName} strikes ${ball.bowlerName} cleanly to the rope.`;
  }
  if (ball.totalRuns === 0) {
    return `${over}: ${ball.bowlerName} to ${ball.batterName}, no run.`;
  }
  return `${over}: ${ball.bowlerName} to ${ball.batterName}, ${ball.totalRuns} run${ball.totalRuns === 1 ? "" : "s"}.`;
}

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
}

export interface InningsSummaryOutput {
  summary: string;
  highlights: string[];
  source: "gemini" | "deterministic_fallback";
}

export interface GroundedAnswerResult {
  answer: string;
  source: "gemini" | "deterministic_fallback" | "refusal";
  grounded: boolean;
  contextVersion: string;
  answeredAt: string;
}

export interface BatchCommentaryResult {
  lines: Map<number, string>;
  source: "gemini" | "deterministic_fallback";
}

/**
 * Validates a batch commentary JSON payload returned by Gemini against the exact
 * set of requested delivery sequence numbers. Rejects missing, duplicate, unknown,
 * or empty commentary entries so text can NEVER attach to the wrong ball.
 */
export function validateBatchCommentaryResponse(
  rawText: string,
  expectedBalls: readonly PersistedBall[],
): Map<number, string> | null {
  const match = rawText.match(/\[[\s\S]*\]/);
  if (!match) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(match[0]);
  } catch {
    return null;
  }

  if (!Array.isArray(parsed)) return null;

  const expectedSeqs = new Set(expectedBalls.map((b) => b.seq));
  const result = new Map<number, string>();

  for (const item of parsed) {
    if (!item || typeof item !== "object") return null;
    const seq = (item as { seq?: unknown }).seq;
    const commentary = (item as { commentary?: unknown }).commentary;
    if (typeof seq !== "number" || !Number.isInteger(seq)) return null;
    if (!expectedSeqs.has(seq)) return null;
    if (result.has(seq)) return null; // Reject duplicate sequence IDs
    if (typeof commentary !== "string") return null;
    const cleaned = commentary.trim().replace(/\s+/g, " ").slice(0, 220);
    if (!cleaned) return null;
    result.set(seq, cleaned);
  }

  // Reject silently omitted deliveries.
  if (result.size !== expectedSeqs.size) return null;
  return result;
}

/**
 * Partial-tolerant batch commentary validator used during live enrichment.
 * Keeps every valid, unique, non-empty line matching a requested delivery `seq`
 * and skips malformed/unknown/duplicate items so valid fallback entries remain intact
 * for any unenriched deliveries.
 */
export function validatePartialBatchCommentaryResponse(
  rawText: string,
  expectedBalls: readonly PersistedBall[],
): Map<number, string> | null {
  const match = rawText.match(/\[[\s\S]*\]/);
  if (!match) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(match[0]);
  } catch {
    return null;
  }

  if (!Array.isArray(parsed)) return null;

  const expectedSeqs = new Set(expectedBalls.map((b) => b.seq));
  const result = new Map<number, string>();
  const duplicateSeqs = new Set<number>();

  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const seq = (item as { seq?: unknown }).seq;
    const commentary = (item as { commentary?: unknown }).commentary;
    if (typeof seq !== "number" || !Number.isInteger(seq)) continue;
    if (!expectedSeqs.has(seq)) continue;
    if (duplicateSeqs.has(seq)) continue;
    if (result.has(seq)) {
      result.delete(seq);
      duplicateSeqs.add(seq);
      continue;
    }
    if (typeof commentary !== "string") continue;
    const cleaned = commentary.trim().replace(/\s+/g, " ").slice(0, 220);
    if (!cleaned) continue;
    result.set(seq, cleaned);
  }

  return result.size > 0 ? result : null;
}

export interface MatchAskContext {
  matchId: string;
  source: "simulated" | "provider_live" | "manual";
  teamAName?: string;
  teamBName?: string;
  series?: string;
  venue?: string;
  format?: string;
  status?: string;
  statusText?: string | null;
  tossSummary?: string | null;
  target?: number | null;
  cycleNumber?: number;
  currentInnings: number;
  scores?: NormalizedScoreLine[];
  scorecard?: NormalizedMatchScorecard | null;
  lastSyncedAt?: string | null;
}

export interface AiProvider {
  isConfigured(): boolean;
  getModel?(): string;
  moderateMessage(text: string): Promise<ModerationResult>;
  generateBallCommentary(ball: PersistedBall): Promise<string>;
  generateBallCommentaryBatch?(balls: PersistedBall[]): Promise<BatchCommentaryResult>;
  answerMatchQuestion(
    question: string,
    balls: PersistedBall[],
    currentInnings: number,
    options?: { target?: number | null; cycleNumber?: number; matchContext?: MatchAskContext },
  ): Promise<string>;
  answerMatchQuestionDetailed?(
    question: string,
    balls: PersistedBall[],
    currentInnings: number,
    options?: { target?: number | null; cycleNumber?: number; matchContext?: MatchAskContext },
  ): Promise<GroundedAnswerResult>;
  generateInningsSummary?(facts: InningsSummaryFacts): Promise<InningsSummaryOutput>;
}

export const INSUFFICIENT_DATA_MESSAGE =
  "Insufficient stored match data to answer that question.";

export interface GroundedContext {
  intent:
    | "current_score"
    | "current_run_rate"
    | "current_wickets"
    | "current_overs"
    | "batting_team"
    | "toss_decision"
    | "venue"
    | "competition"
    | "innings_status"
    | "top_scorer"
    | "most_wickets"
    | "runs_needed"
    | "extras"
    | "previous_over"
    | "currently_batting";
  facts: Record<string, string | number>;
  allowedNumbers: Set<string>;
  deterministicAnswer: string;
  contextVersion: string;
}

export interface ClassifiedGeminiError {
  status: number | null;
  category:
    | "invalid_request"
    | "auth_error"
    | "model_not_found"
    | "rate_limited"
    | "upstream_unavailable"
    | "timeout"
    | "empty_response"
    | "unknown";
  retryable: boolean;
  message: string;
}

export function classifyGeminiError(err: unknown): ClassifiedGeminiError {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const statusMatch =
    (err as { status?: number })?.status ??
    (rawMessage.match(/\b(400|401|403|404|429|500|502|503|504)\b/)
      ? Number(RegExp.$1)
      : null);
  const lower = rawMessage.toLowerCase();

  if (lower.includes("timeout") || lower.includes("aborted")) {
    return { status: statusMatch, category: "timeout", retryable: true, message: "Gemini request timed out." };
  }
  if (statusMatch === 401 || statusMatch === 403 || lower.includes("api key") || lower.includes("permission")) {
    return { status: statusMatch, category: "auth_error", retryable: false, message: "Gemini authentication or permission error." };
  }
  if (statusMatch === 404 || lower.includes("not found") || lower.includes("deprecated")) {
    return { status: statusMatch, category: "model_not_found", retryable: false, message: "Configured Gemini model is unavailable or unsupported." };
  }
  if (statusMatch === 429 || lower.includes("quota") || lower.includes("rate limit")) {
    return { status: statusMatch, category: "rate_limited", retryable: true, message: "Gemini quota or rate limit reached." };
  }
  if (statusMatch === 400) {
    return { status: statusMatch, category: "invalid_request", retryable: false, message: "Invalid request configuration sent to Gemini." };
  }
  if (statusMatch !== null && statusMatch >= 500) {
    return { status: statusMatch, category: "upstream_unavailable", retryable: true, message: "Gemini upstream service temporarily unavailable." };
  }
  if (lower.includes("empty")) {
    return { status: statusMatch, category: "empty_response", retryable: false, message: "Gemini returned an empty response." };
  }
  return { status: statusMatch, category: "unknown", retryable: false, message: "Gemini generation failed." };
}

function collectNumbers(text: string): string[] {
  return text.match(/\d+(?:\.\d+)?/g) ?? [];
}

/**
 * Validates that every numeric figure mentioned by an LLM response exists in the retrieved facts.
 * Rejects fabricated statistics (including invented totals, averages, strike rates, etc.).
 */
export function validateNumericGrounding(answer: string, allowedNumbers: Set<string>): boolean {
  const found = collectNumbers(answer);
  for (const num of found) {
    if (allowedNumbers.has(num)) continue;
    const asFloat = Number(num);
    let matched = false;
    for (const allowed of allowedNumbers) {
      if (Number(allowed) === asFloat) {
        matched = true;
        break;
      }
    }
    if (!matched) return false;
  }
  return true;
}

function registerNumbers(facts: Record<string, string | number>, extraText = ""): Set<string> {
  const allowed = new Set<string>();
  for (const val of Object.values(facts)) {
    for (const n of collectNumbers(String(val))) allowed.add(n);
  }
  for (const n of collectNumbers(extraText)) allowed.add(n);
  return allowed;
}

/**
 * Source-aware grounded context builder supporting BOTH:
 * - Simulator ball-by-ball records
 * - Provider aggregate scores (`scores_json`), match metadata, and cached scorecard details
 */
export function buildGroundedMatchContext(
  question: string,
  allBalls: PersistedBall[],
  currentInnings: number,
  options?: { target?: number | null; cycleNumber?: number; matchContext?: MatchAskContext },
): { context: GroundedContext | null; refusalMessage?: string } {
  const q = question.toLowerCase();
  const mc = options?.matchContext;
  const cycleBalls =
    options?.cycleNumber !== undefined
      ? allBalls.filter((b) => (b.cycleNumber ?? 1) === options.cycleNumber)
      : allBalls;

  const isProvider = mc?.source === "provider_live";
  const providerScores = mc?.scores ?? [];
  const latestProviderScore =
    providerScores.length > 0 ? providerScores[providerScores.length - 1] : null;
  const scorecard = mc?.scorecard ?? null;
  const contextVersion = isProvider
    ? scorecard
      ? "provider_scorecard_v1"
      : "provider_aggregate_v1"
    : "simulator_bbb_v1";

  // 1. Metadata questions work for both provider and simulator whenever context is available.
  if (q.includes("toss")) {
    if (mc?.tossSummary && mc.tossSummary.trim().length > 0) {
      const deterministicAnswer = `Toss: ${mc.tossSummary}.`;
      const facts = { toss: mc.tossSummary };
      return {
        context: {
          intent: "toss_decision",
          facts,
          allowedNumbers: registerNumbers(facts, deterministicAnswer),
          deterministicAnswer,
          contextVersion,
        },
      };
    }
    if (scorecard?.tossWinner) {
      const choice = scorecard.tossChoice ? ` and opted to ${scorecard.tossChoice}` : "";
      const deterministicAnswer = `${scorecard.tossWinner} won the toss${choice}.`;
      const facts = { tossWinner: scorecard.tossWinner, tossChoice: scorecard.tossChoice ?? "" };
      return {
        context: {
          intent: "toss_decision",
          facts,
          allowedNumbers: registerNumbers(facts, deterministicAnswer),
          deterministicAnswer,
          contextVersion,
        },
      };
    }
    return {
      context: null,
      refusalMessage: "Toss details are not available in the stored data for this match.",
    };
  }

  if (q.includes("venue") || q.includes("where is") || q.includes("stadium") || q.includes("ground")) {
    if (mc?.venue) {
      const deterministicAnswer = `This match is played at ${mc.venue}.`;
      const facts = { venue: mc.venue };
      return {
        context: {
          intent: "venue",
          facts,
          allowedNumbers: registerNumbers(facts, deterministicAnswer),
          deterministicAnswer,
          contextVersion,
        },
      };
    }
  }

  if (q.includes("series") || q.includes("tournament") || q.includes("competition")) {
    if (mc?.series) {
      const formatPart = mc.format ? ` (${mc.format})` : "";
      const deterministicAnswer = `This fixture is part of ${mc.series}${formatPart}.`;
      const facts = { competition: mc.series, format: mc.format ?? "" };
      return {
        context: {
          intent: "competition",
          facts,
          allowedNumbers: registerNumbers(facts, deterministicAnswer),
          deterministicAnswer,
          contextVersion,
        },
      };
    }
  }

  // 2. Provider match path (uses verified aggregate scores_json and cached scorecard if present)
  if (isProvider && cycleBalls.length === 0) {
    if (q.includes("previous over") || q.includes("last over") || q.includes("last delivery") || q.includes("boundary")) {
      return {
        context: null,
        refusalMessage:
          "Delivery-by-delivery commentary is not available for this match. I can answer questions about the current score, overs, wickets, run rate, toss, or venue.",
      };
    }

    if (q.includes("top scorer") || q.includes("highest scorer") || q.includes("most runs") || q.includes("batting")) {
      if (scorecard && scorecard.innings.some((i) => i.batting.length > 0)) {
        const allBat = scorecard.innings.flatMap((i) => i.batting);
        const top = allBat.reduce((best, row) => (row.runs > best.runs ? row : best), allBat[0]!);
        const deterministicAnswer = `${top.playerName} is the top scorer with ${top.runs} runs off ${top.balls} balls based on the verified scorecard.`;
        const facts = { topScorer: top.playerName, runs: top.runs, balls: top.balls };
        return {
          context: {
            intent: "top_scorer",
            facts,
            allowedNumbers: registerNumbers(facts, deterministicAnswer),
            deterministicAnswer,
            contextVersion,
          },
        };
      }
      if (!q.includes("which team") && !q.includes("who is batting")) {
        return {
          context: null,
          refusalMessage:
            "The detailed batting scorecard is not available for this match yet. I can verify the current innings score, overs and wickets.",
        };
      }
    }

    if (q.includes("most wickets") || q.includes("top bowler") || q.includes("best bowler") || q.includes("bowling")) {
      if (scorecard && scorecard.innings.some((i) => i.bowling.length > 0)) {
        const allBowl = scorecard.innings.flatMap((i) => i.bowling);
        const best = allBowl.reduce(
          (acc, row) =>
            row.wickets > acc.wickets || (row.wickets === acc.wickets && row.runs < acc.runs)
              ? row
              : acc,
          allBowl[0]!,
        );
        const deterministicAnswer = `${best.playerName} has the best bowling figures with ${best.wickets}/${best.runs} in ${best.overs} overs.`;
        const facts = {
          bowler: best.playerName,
          wickets: best.wickets,
          runsConceded: best.runs,
          overs: best.overs,
        };
        return {
          context: {
            intent: "most_wickets",
            facts,
            allowedNumbers: registerNumbers(facts, deterministicAnswer),
            deterministicAnswer,
            contextVersion,
          },
        };
      }
      return {
        context: null,
        refusalMessage:
          "The bowling figures are not included in the available match data.",
      };
    }

    if (q.includes("extras")) {
      if (scorecard && scorecard.innings.length > 0) {
        const totalExtras = scorecard.innings.reduce((sum, i) => sum + i.extras, 0);
        const deterministicAnswer = `${totalExtras} extras have been recorded in the verified scorecard.`;
        const facts = { extras: totalExtras };
        return {
          context: {
            intent: "extras",
            facts,
            allowedNumbers: registerNumbers(facts, deterministicAnswer),
            deterministicAnswer,
            contextVersion,
          },
        };
      }
      return {
        context: null,
        refusalMessage:
          "Detailed extras are not included in the aggregate live score feed.",
      };
    }

    if (!latestProviderScore) {
      return {
        context: null,
        refusalMessage: "Live score details have not been published for this match yet.",
      };
    }

    const rr = computeRunRateFromOvers(latestProviderScore.runs, latestProviderScore.overs);
    const legalBalls = oversToLegalBalls(latestProviderScore.overs);

    if (q.includes("wicket")) {
      const wText =
        latestProviderScore.wickets === 0
          ? `No wickets have fallen. ${latestProviderScore.inningsLabel}: ${latestProviderScore.runs}/${latestProviderScore.wickets} (${latestProviderScore.overs} ov).`
          : `${latestProviderScore.wickets} wicket${latestProviderScore.wickets === 1 ? "" : "s"} have fallen. ${latestProviderScore.inningsLabel}: ${latestProviderScore.runs}/${latestProviderScore.wickets} (${latestProviderScore.overs} ov).`;
      const facts = {
        innings: latestProviderScore.inningsLabel,
        runs: latestProviderScore.runs,
        wickets: latestProviderScore.wickets,
        overs: latestProviderScore.overs,
      };
      return {
        context: {
          intent: "current_wickets",
          facts,
          allowedNumbers: registerNumbers(facts, wText),
          deterministicAnswer: wText,
          contextVersion,
        },
      };
    }

    if (q.includes("run rate")) {
      const deterministicAnswer = `Current run rate is ${rr.toFixed(2)} runs per over (${latestProviderScore.runs}/${latestProviderScore.wickets} in ${latestProviderScore.overs} overs, ${legalBalls} legal balls).`;
      const facts = {
        runRate: rr.toFixed(2),
        runs: latestProviderScore.runs,
        wickets: latestProviderScore.wickets,
        overs: latestProviderScore.overs,
        legalBalls,
      };
      return {
        context: {
          intent: "current_run_rate",
          facts,
          allowedNumbers: registerNumbers(facts, deterministicAnswer),
          deterministicAnswer,
          contextVersion,
        },
      };
    }

    if (q.includes("over")) {
      const deterministicAnswer = `${latestProviderScore.inningsLabel} is at ${latestProviderScore.overs} overs (${latestProviderScore.runs}/${latestProviderScore.wickets}).`;
      const facts = {
        innings: latestProviderScore.inningsLabel,
        overs: latestProviderScore.overs,
        runs: latestProviderScore.runs,
        wickets: latestProviderScore.wickets,
      };
      return {
        context: {
          intent: "current_overs",
          facts,
          allowedNumbers: registerNumbers(facts, deterministicAnswer),
          deterministicAnswer,
          contextVersion,
        },
      };
    }

    if (q.includes("which team") || q.includes("who is batting") || q.includes("currently batting")) {
      const deterministicAnswer = `Current innings: ${latestProviderScore.inningsLabel} (${latestProviderScore.runs}/${latestProviderScore.wickets} in ${latestProviderScore.overs} overs).`;
      const facts = {
        battingInnings: latestProviderScore.inningsLabel,
        runs: latestProviderScore.runs,
        wickets: latestProviderScore.wickets,
        overs: latestProviderScore.overs,
      };
      return {
        context: {
          intent: "batting_team",
          facts,
          allowedNumbers: registerNumbers(facts, deterministicAnswer),
          deterministicAnswer,
          contextVersion,
        },
      };
    }

    if (q.includes("score") || q.includes("status") || q.includes("how many runs")) {
      const summaryLines = providerScores
        .map((s) => `${s.inningsLabel}: ${s.runs}/${s.wickets} (${s.overs} ov)`)
        .join("; ");
      const statusPart = mc?.statusText ? ` ${mc.statusText}.` : "";
      const deterministicAnswer = `${summaryLines}.${statusPart}`;
      const facts: Record<string, string | number> = {
        summary: summaryLines,
        status: mc?.statusText ?? mc?.status ?? "",
      };
      return {
        context: {
          intent: "current_score",
          facts,
          allowedNumbers: registerNumbers(facts, deterministicAnswer),
          deterministicAnswer,
          contextVersion,
        },
      };
    }

    return {
      context: null,
      refusalMessage:
        "I can answer questions about the current score, wickets, overs, run rate, batting innings, toss, and venue from verified live score data.",
    };
  }

  // 3. Simulator / ball-by-ball path
  if (cycleBalls.length === 0) return { context: null, refusalMessage: INSUFFICIENT_DATA_MESSAGE };

  const inningsScore = deriveInningsScore(cycleBalls, currentInnings, options?.cycleNumber);

  if (q.includes("top scorer") || q.includes("highest scorer") || q.includes("most runs")) {
    const top = deriveTopScorer(cycleBalls);
    if (!top) return { context: null, refusalMessage: INSUFFICIENT_DATA_MESSAGE };
    const deterministicAnswer = `${top.name} is the top scorer with ${top.runs} runs off ${top.balls} balls based on stored match records.`;
    const facts = { topScorer: top.name, runs: top.runs, ballsFaced: top.balls };
    return {
      context: {
        intent: "top_scorer",
        facts,
        allowedNumbers: registerNumbers(facts, deterministicAnswer),
        deterministicAnswer,
        contextVersion,
      },
    };
  }

  if (q.includes("most wickets") || q.includes("top bowler") || q.includes("leading wicket")) {
    const bowlerMap = new Map<string, { wickets: number; runs: number }>();
    for (const b of cycleBalls) {
      const entry = bowlerMap.get(b.bowlerName) ?? { wickets: 0, runs: 0 };
      if (b.isWicket) entry.wickets += 1;
      if (b.extraType !== "bye" && b.extraType !== "leg_bye") entry.runs += b.totalRuns;
      bowlerMap.set(b.bowlerName, entry);
    }
    let best: { name: string; wickets: number; runs: number } | null = null;
    for (const [name, stat] of bowlerMap.entries()) {
      if (
        !best ||
        stat.wickets > best.wickets ||
        (stat.wickets === best.wickets && stat.runs < best.runs)
      ) {
        best = { name, ...stat };
      }
    }
    if (!best || best.wickets === 0) return { context: null, refusalMessage: INSUFFICIENT_DATA_MESSAGE };
    const deterministicAnswer = `${best.name} has taken the most wickets with ${best.wickets} wicket${best.wickets === 1 ? "" : "s"} for ${best.runs} runs in stored match records.`;
    const facts = { bowler: best.name, wickets: best.wickets, runsConceded: best.runs };
    return {
      context: {
        intent: "most_wickets",
        facts,
        allowedNumbers: registerNumbers(facts, deterministicAnswer),
        deterministicAnswer,
        contextVersion,
      },
    };
  }

  if (q.includes("need") || q.includes("target") || q.includes("required")) {
    if (options?.target === null || options?.target === undefined) {
      return { context: null, refusalMessage: INSUFFICIENT_DATA_MESSAGE };
    }
    const runsNeeded = Math.max(options.target - inningsScore.runs, 0);
    const deterministicAnswer = `The batting team needs ${runsNeeded} more run${runsNeeded === 1 ? "" : "s"} to reach the target of ${options.target} (current score ${inningsScore.runs}/${inningsScore.wickets}).`;
    const facts = {
      target: options.target,
      currentRuns: inningsScore.runs,
      wickets: inningsScore.wickets,
      runsNeeded,
    };
    return {
      context: {
        intent: "runs_needed",
        facts,
        allowedNumbers: registerNumbers(facts, deterministicAnswer),
        deterministicAnswer,
        contextVersion,
      },
    };
  }

  if (q.includes("run rate")) {
    const deterministicAnswer = `Current run rate for innings ${currentInnings} is ${inningsScore.runRate.toFixed(2)} (${inningsScore.runs}/${inningsScore.wickets} in ${inningsScore.overs} overs).`;
    const facts = {
      innings: currentInnings,
      runRate: inningsScore.runRate.toFixed(2),
      runs: inningsScore.runs,
      wickets: inningsScore.wickets,
      overs: inningsScore.overs,
    };
    return {
      context: {
        intent: "current_run_rate",
        facts,
        allowedNumbers: registerNumbers(facts, deterministicAnswer),
        deterministicAnswer,
        contextVersion,
      },
    };
  }

  if (q.includes("wicket")) {
    const deterministicAnswer = `${inningsScore.wickets} wicket${inningsScore.wickets === 1 ? "" : "s"} have fallen in innings ${currentInnings} according to stored deliveries.`;
    const facts = { innings: currentInnings, wickets: inningsScore.wickets };
    return {
      context: {
        intent: "current_wickets",
        facts,
        allowedNumbers: registerNumbers(facts, deterministicAnswer),
        deterministicAnswer,
        contextVersion,
      },
    };
  }

  if (q.includes("previous over") || q.includes("last over")) {
    const inningsBalls = cycleBalls.filter((b) => b.inningsNumber === currentInnings);
    if (inningsBalls.length === 0) return { context: null, refusalMessage: INSUFFICIENT_DATA_MESSAGE };
    const maxOver = Math.max(...inningsBalls.map((b) => b.overNumber), 0);
    const targetOver = maxOver > 1 ? maxOver - 1 : maxOver;
    const overBalls = inningsBalls.filter((b) => b.overNumber === targetOver);
    if (overBalls.length === 0) return { context: null, refusalMessage: INSUFFICIENT_DATA_MESSAGE };
    const runs = overBalls.reduce((sum, b) => sum + b.totalRuns, 0);
    const wickets = overBalls.filter((b) => b.isWicket).length;
    const deterministicAnswer = `Over ${targetOver} produced ${runs} run${runs === 1 ? "" : "s"} and ${wickets} wicket${wickets === 1 ? "" : "s"}.`;
    const facts = { overNumber: targetOver, runs, wickets };
    return {
      context: {
        intent: "previous_over",
        facts,
        allowedNumbers: registerNumbers(facts, deterministicAnswer),
        deterministicAnswer,
        contextVersion,
      },
    };
  }

  if (q.includes("currently batting") || q.includes("last batter") || q.includes("who is batting")) {
    const latest = cycleBalls[cycleBalls.length - 1];
    if (!latest) return { context: null, refusalMessage: INSUFFICIENT_DATA_MESSAGE };
    const deterministicAnswer = `Latest recorded delivery featured ${latest.batterName} facing ${latest.bowlerName} (over ${latest.overNumber}.${latest.legalBallInOver}).`;
    const facts = {
      batter: latest.batterName,
      bowler: latest.bowlerName,
      over: `${latest.overNumber}.${latest.legalBallInOver}`,
      seq: latest.seq,
    };
    return {
      context: {
        intent: "currently_batting",
        facts,
        allowedNumbers: registerNumbers(facts, deterministicAnswer),
        deterministicAnswer,
        contextVersion,
      },
    };
  }

  if (q.includes("score") || q.includes("how many runs")) {
    const deterministicAnswer = `Current score for innings ${currentInnings} is ${inningsScore.runs}/${inningsScore.wickets} in ${inningsScore.overs} overs.`;
    const facts = {
      innings: currentInnings,
      runs: inningsScore.runs,
      wickets: inningsScore.wickets,
      overs: inningsScore.overs,
    };
    return {
      context: {
        intent: "current_score",
        facts,
        allowedNumbers: registerNumbers(facts, deterministicAnswer),
        deterministicAnswer,
        contextVersion,
      },
    };
  }

  return { context: null, refusalMessage: INSUFFICIENT_DATA_MESSAGE };
}

/** Backwards-compatible wrapper used by existing unit tests. */
export function extractGroundedContext(
  question: string,
  allBalls: PersistedBall[],
  currentInnings: number,
  options?: { target?: number | null; cycleNumber?: number; matchContext?: MatchAskContext },
): GroundedContext | null {
  return buildGroundedMatchContext(question, allBalls, currentInnings, options).context;
}

export function buildGroundedAnswer(
  question: string,
  balls: PersistedBall[],
  currentInnings: number,
  options?: { target?: number | null; cycleNumber?: number; matchContext?: MatchAskContext },
): string {
  const { context, refusalMessage } = buildGroundedMatchContext(
    question,
    balls,
    currentInnings,
    options,
  );
  return context ? context.deterministicAnswer : refusalMessage ?? INSUFFICIENT_DATA_MESSAGE;
}

export function buildDeterministicInningsSummary(facts: InningsSummaryFacts): InningsSummaryOutput {
  const highlights: string[] = [
    facts.topScorer
      ? `Top scorer: ${facts.topScorer.name} with ${facts.topScorer.runs} runs off ${facts.topScorer.balls} balls.`
      : `Team total: ${facts.runs}/${facts.wickets} in ${facts.overs} overs.`,
    facts.bestBowler
      ? `Best bowler: ${facts.bestBowler.name} with ${facts.bestBowler.wickets} wicket(s) for ${facts.bestBowler.runsConceded} runs.`
      : `Run rate finished at ${facts.runRate.toFixed(2)} runs per over.`,
    facts.highestOver
      ? `Highest-scoring over: Over ${facts.highestOver.overNumber} yielded ${facts.highestOver.runs} run(s).`
      : `Wickets fallen: ${facts.wickets}.`,
  ];
  return {
    summary: `Innings ${facts.inningsNumber} (cycle ${facts.cycleNumber}) ended at ${facts.runs}/${facts.wickets} in ${facts.overs} overs (RR ${facts.runRate.toFixed(2)}).`,
    highlights,
    source: "deterministic_fallback",
  };
}

export class GeminiAiProvider implements AiProvider {
  private readonly client: GoogleGenAI;
  private readonly model: string;

  constructor(apiKey: string, model = DEFAULT_GEMINI_MODEL) {
    this.client = new GoogleGenAI({ apiKey });
    this.model = model;
  }

  isConfigured(): boolean {
    return true;
  }

  getModel(): string {
    return this.model;
  }

  async moderateMessage(text: string): Promise<ModerationResult> {
    const response = await this.client.models.generateContent({
      model: this.model,
      contents: [
        "Classify if the following cricket fan chat message contains hate speech, severe abuse, threats, harassment, or spam.",
        'Respond strictly with JSON: {"allowed":true} or {"allowed":false,"reason":"short reason"}.',
        `Message: ${JSON.stringify(text)}`,
      ].join("\n"),
    });
    const raw = response.text?.trim() ?? "";
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error("Unexpected moderation response format from Gemini.");
    }
    const parsed = JSON.parse(match[0]) as { allowed?: unknown; reason?: unknown };
    return {
      allowed: Boolean(parsed.allowed),
      reason: typeof parsed.reason === "string" ? parsed.reason : undefined,
    };
  }

  async generateBallCommentary(ball: PersistedBall): Promise<string> {
    const factLine = [
      `Over ${ball.overNumber}.${ball.legalBallInOver}`,
      `Bowler: ${ball.bowlerName}`,
      `Batter: ${ball.batterName}`,
      `Total runs: ${ball.totalRuns}`,
      `Extra: ${ball.extraType}`,
      `Wicket: ${ball.isWicket ? ball.wicketType ?? "out" : "no"}`,
    ].join(", ");

    const response = await this.client.models.generateContent({
      model: this.model,
      contents: [
        "Write exactly ONE concise cricket commentary sentence using ONLY the facts below. Do not invent events or statistics.",
        factLine,
      ].join("\n"),
    });
    const line = response.text?.trim();
    if (!line) throw new Error("Empty commentary response from Gemini.");
    return line.replace(/\s+/g, " ").slice(0, 220);
  }

  async generateBallCommentaryBatch(balls: PersistedBall[]): Promise<BatchCommentaryResult> {
    if (balls.length === 0) {
      return { lines: new Map(), source: "gemini" };
    }

    const structured = balls.map((ball) => ({
      deliveryId: ball.id,
      matchId: ball.matchId,
      cycleNumber: ball.cycleNumber ?? 1,
      seq: ball.seq,
      innings: ball.inningsNumber,
      over: ball.overNumber,
      ballInOver: ball.legalBallInOver,
      isLegalDelivery: ball.isLegalDelivery,
      striker: ball.batterName,
      bowler: ball.bowlerName,
      runsBatter: ball.runsBatter,
      runsExtras: ball.runsExtras,
      totalRuns: ball.totalRuns,
      extraType: ball.extraType,
      isWicket: ball.isWicket,
      wicketType: ball.wicketType ?? null,
      dismissedBatter: ball.dismissedBatter ?? null,
    }));

    const response = await this.client.models.generateContent({
      model: this.model,
      contents: [
        "Write exactly ONE distinct, concise, broadcast-style cricket commentary sentence for each individual delivery in the JSON array below.",
        "Do NOT combine deliveries into one summary paragraph and do NOT repeat the same commentary line across deliveries.",
        "Use ONLY the structured facts for each delivery. Never invent a wicket, boundary, player action, score, prior event, partnership, or statistic.",
        'Respond strictly with a JSON array of objects: [{"seq": <number>, "commentary": "<one sentence>"}].',
        `Deliveries: ${JSON.stringify(structured)}`,
      ].join("\n"),
    });

    const validated = validatePartialBatchCommentaryResponse(response.text?.trim() ?? "", balls);
    if (!validated) {
      throw new Error("Malformed batch commentary response from Gemini.");
    }
    return { lines: validated, source: "gemini" };
  }

  async answerMatchQuestionDetailed(
    question: string,
    balls: PersistedBall[],
    currentInnings: number,
    options?: { target?: number | null; cycleNumber?: number; matchContext?: MatchAskContext },
  ): Promise<GroundedAnswerResult> {
    const answeredAt = new Date().toISOString();
    const { context: ctx, refusalMessage } = buildGroundedMatchContext(
      question,
      balls,
      currentInnings,
      options,
    );
    if (!ctx) {
      return {
        answer: refusalMessage ?? INSUFFICIENT_DATA_MESSAGE,
        source: "refusal",
        grounded: false,
        contextVersion: options?.matchContext?.source === "provider_live" ? "provider_aggregate_v1" : "simulator_bbb_v1",
        answeredAt,
      };
    }

    try {
      const response = await this.client.models.generateContent({
        model: this.model,
        contents: [
          "Answer the cricket question in ONE short factual sentence using ONLY the verified JSON facts below.",
          "Do NOT add any extra numbers, averages, or outside knowledge.",
          `Question: ${JSON.stringify(question)}`,
          `Verified facts: ${JSON.stringify(ctx.facts)}`,
        ].join("\n"),
      });
      const candidate = response.text?.trim().replace(/\s+/g, " ");
      if (!candidate || !validateNumericGrounding(candidate, ctx.allowedNumbers)) {
        return {
          answer: ctx.deterministicAnswer,
          source: "deterministic_fallback",
          grounded: true,
          contextVersion: ctx.contextVersion,
          answeredAt,
        };
      }
      return {
        answer: candidate,
        source: "gemini",
        grounded: true,
        contextVersion: ctx.contextVersion,
        answeredAt,
      };
    } catch {
      return {
        answer: ctx.deterministicAnswer,
        source: "deterministic_fallback",
        grounded: true,
        contextVersion: ctx.contextVersion,
        answeredAt,
      };
    }
  }

  async answerMatchQuestion(
    question: string,
    balls: PersistedBall[],
    currentInnings: number,
    options?: { target?: number | null; cycleNumber?: number; matchContext?: MatchAskContext },
  ): Promise<string> {
    const detailed = await this.answerMatchQuestionDetailed(question, balls, currentInnings, options);
    return detailed.answer;
  }

  async generateInningsSummary(facts: InningsSummaryFacts): Promise<InningsSummaryOutput> {
    const fallback = buildDeterministicInningsSummary(facts);
    try {
      const allowed = new Set<string>(collectNumbers(JSON.stringify(facts)));
      const response = await this.client.models.generateContent({
        model: this.model,
        contents: [
          "Summarize this completed cricket innings using ONLY the verified JSON facts below.",
          'Respond strictly with JSON: {"summary":"one sentence","highlights":["h1","h2","h3"]}.',
          "Do NOT invent any number or event not present in the facts.",
          `Facts: ${JSON.stringify(facts)}`,
        ].join("\n"),
      });
      const raw = response.text?.trim() ?? "";
      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) return fallback;
      const parsed = JSON.parse(match[0]) as { summary?: unknown; highlights?: unknown };
      const summary = typeof parsed.summary === "string" ? parsed.summary.trim() : "";
      const highlights = Array.isArray(parsed.highlights)
        ? parsed.highlights.map((h) => String(h).trim()).filter(Boolean).slice(0, 3)
        : [];
      if (
        !summary ||
        highlights.length === 0 ||
        !validateNumericGrounding(summary, allowed) ||
        highlights.some((h) => !validateNumericGrounding(h, allowed))
      ) {
        return fallback;
      }
      return { summary, highlights, source: "gemini" };
    } catch {
      return fallback;
    }
  }
}

export class UnavailableAiProvider implements AiProvider {
  constructor(private readonly allowDevModerationFallback = false) {}

  isConfigured(): boolean {
    return false;
  }

  getModel(): string {
    return "unconfigured";
  }

  moderateMessage(text: string): Promise<ModerationResult> {
    if (!this.allowDevModerationFallback) {
      return Promise.reject(new Error("AI moderation provider is not configured."));
    }
    const abusive = /\b(idiot|stupid|hate|kill|abuse)\b/i.test(text);
    return Promise.resolve(
      abusive
        ? { allowed: false, reason: "Message blocked by development moderation filter." }
        : { allowed: true },
    );
  }

  generateBallCommentary(_ball: PersistedBall): Promise<string> {
    return Promise.reject(new Error("AI commentary provider is not configured."));
  }

  answerMatchQuestionDetailed(
    question: string,
    balls: PersistedBall[],
    currentInnings: number,
    options?: { target?: number | null; cycleNumber?: number; matchContext?: MatchAskContext },
  ): Promise<GroundedAnswerResult> {
    const { context, refusalMessage } = buildGroundedMatchContext(
      question,
      balls,
      currentInnings,
      options,
    );
    return Promise.resolve({
      answer: context ? context.deterministicAnswer : refusalMessage ?? INSUFFICIENT_DATA_MESSAGE,
      source: context ? "deterministic_fallback" : "refusal",
      grounded: Boolean(context),
      contextVersion:
        context?.contextVersion ??
        (options?.matchContext?.source === "provider_live" ? "provider_aggregate_v1" : "simulator_bbb_v1"),
      answeredAt: new Date().toISOString(),
    });
  }

  answerMatchQuestion(
    question: string,
    balls: PersistedBall[],
    currentInnings: number,
    options?: { target?: number | null; cycleNumber?: number; matchContext?: MatchAskContext },
  ): Promise<string> {
    return Promise.resolve(buildGroundedAnswer(question, balls, currentInnings, options));
  }

  generateInningsSummary(facts: InningsSummaryFacts): Promise<InningsSummaryOutput> {
    return Promise.resolve(buildDeterministicInningsSummary(facts));
  }
}

export { deriveInningsSummaryFacts };
