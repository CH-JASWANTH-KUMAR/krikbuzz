import { GoogleGenAI } from "@google/genai";
import {
  deriveInningsScore,
  deriveInningsSummaryFacts,
  deriveTopScorer,
  type InningsSummaryFacts,
  type PersistedBall,
} from "../matches/scoring.js";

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
}

export interface AiProvider {
  isConfigured(): boolean;
  moderateMessage(text: string): Promise<ModerationResult>;
  generateBallCommentary(ball: PersistedBall): Promise<string>;
  answerMatchQuestion(
    question: string,
    balls: PersistedBall[],
    currentInnings: number,
    options?: { target?: number | null; cycleNumber?: number },
  ): Promise<string>;
  generateInningsSummary?(facts: InningsSummaryFacts): Promise<InningsSummaryOutput>;
}

export const INSUFFICIENT_DATA_MESSAGE =
  "Insufficient stored match data to answer that question.";

export interface GroundedContext {
  intent:
    | "top_scorer"
    | "most_wickets"
    | "run_rate"
    | "wickets"
    | "runs_needed"
    | "previous_over"
    | "currently_batting";
  facts: Record<string, string | number>;
  allowedNumbers: Set<string>;
  deterministicAnswer: string;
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
    // Allow integer equivalence (e.g. "6" matching "6.00")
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

/**
 * Deterministic fact retrieval executed BEFORE calling any LLM.
 * Returns null if the question cannot be answered from stored match deliveries.
 */
export function extractGroundedContext(
  question: string,
  allBalls: PersistedBall[],
  currentInnings: number,
  options?: { target?: number | null; cycleNumber?: number },
): GroundedContext | null {
  const cycleBalls =
    options?.cycleNumber !== undefined
      ? allBalls.filter((b) => (b.cycleNumber ?? 1) === options.cycleNumber)
      : allBalls;

  if (cycleBalls.length === 0) return null;

  const q = question.toLowerCase();
  const inningsScore = deriveInningsScore(cycleBalls, currentInnings, options?.cycleNumber);

  const registerNumbers = (facts: Record<string, string | number>, extraText = ""): Set<string> => {
    const allowed = new Set<string>();
    for (const val of Object.values(facts)) {
      for (const n of collectNumbers(String(val))) allowed.add(n);
    }
    for (const n of collectNumbers(extraText)) allowed.add(n);
    return allowed;
  };

  if (q.includes("top scorer") || q.includes("highest scorer") || q.includes("most runs")) {
    const top = deriveTopScorer(cycleBalls);
    if (!top) return null;
    const deterministicAnswer = `${top.name} is the top scorer with ${top.runs} runs off ${top.balls} balls based on stored match records.`;
    const facts = { topScorer: top.name, runs: top.runs, ballsFaced: top.balls };
    return {
      intent: "top_scorer",
      facts,
      allowedNumbers: registerNumbers(facts, deterministicAnswer),
      deterministicAnswer,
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
    if (!best || best.wickets === 0) return null;
    const deterministicAnswer = `${best.name} has taken the most wickets with ${best.wickets} wicket${best.wickets === 1 ? "" : "s"} for ${best.runs} runs in stored match records.`;
    const facts = { bowler: best.name, wickets: best.wickets, runsConceded: best.runs };
    return {
      intent: "most_wickets",
      facts,
      allowedNumbers: registerNumbers(facts, deterministicAnswer),
      deterministicAnswer,
    };
  }

  if (q.includes("need") || q.includes("target") || q.includes("required")) {
    if (options?.target === null || options?.target === undefined) return null;
    const runsNeeded = Math.max(options.target - inningsScore.runs, 0);
    const deterministicAnswer = `The batting team needs ${runsNeeded} more run${runsNeeded === 1 ? "" : "s"} to reach the target of ${options.target} (current score ${inningsScore.runs}/${inningsScore.wickets}).`;
    const facts = {
      target: options.target,
      currentRuns: inningsScore.runs,
      wickets: inningsScore.wickets,
      runsNeeded,
    };
    return {
      intent: "runs_needed",
      facts,
      allowedNumbers: registerNumbers(facts, deterministicAnswer),
      deterministicAnswer,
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
      intent: "run_rate",
      facts,
      allowedNumbers: registerNumbers(facts, deterministicAnswer),
      deterministicAnswer,
    };
  }

  if (q.includes("wicket")) {
    const deterministicAnswer = `${inningsScore.wickets} wicket${inningsScore.wickets === 1 ? "" : "s"} have fallen in innings ${currentInnings} according to stored deliveries.`;
    const facts = { innings: currentInnings, wickets: inningsScore.wickets };
    return {
      intent: "wickets",
      facts,
      allowedNumbers: registerNumbers(facts, deterministicAnswer),
      deterministicAnswer,
    };
  }

  if (q.includes("previous over") || q.includes("last over")) {
    const inningsBalls = cycleBalls.filter((b) => b.inningsNumber === currentInnings);
    if (inningsBalls.length === 0) return null;
    const maxOver = Math.max(...inningsBalls.map((b) => b.overNumber), 0);
    const targetOver = maxOver > 1 ? maxOver - 1 : maxOver;
    const overBalls = inningsBalls.filter((b) => b.overNumber === targetOver);
    if (overBalls.length === 0) return null;
    const runs = overBalls.reduce((sum, b) => sum + b.totalRuns, 0);
    const wickets = overBalls.filter((b) => b.isWicket).length;
    const deterministicAnswer = `Over ${targetOver} produced ${runs} run${runs === 1 ? "" : "s"} and ${wickets} wicket${wickets === 1 ? "" : "s"}.`;
    const facts = { overNumber: targetOver, runs, wickets };
    return {
      intent: "previous_over",
      facts,
      allowedNumbers: registerNumbers(facts, deterministicAnswer),
      deterministicAnswer,
    };
  }

  if (q.includes("currently batting") || q.includes("last batter") || q.includes("who is batting")) {
    const latest = cycleBalls[cycleBalls.length - 1];
    if (!latest) return null;
    const deterministicAnswer = `Latest recorded delivery featured ${latest.batterName} facing ${latest.bowlerName} (over ${latest.overNumber}.${latest.legalBallInOver}).`;
    const facts = {
      batter: latest.batterName,
      bowler: latest.bowlerName,
      over: `${latest.overNumber}.${latest.legalBallInOver}`,
      seq: latest.seq,
    };
    return {
      intent: "currently_batting",
      facts,
      allowedNumbers: registerNumbers(facts, deterministicAnswer),
      deterministicAnswer,
    };
  }

  return null;
}

/**
 * Deterministic fact-grounding check used BEFORE calling any LLM.
 * Prevents hallucinating statistics or answering outside stored match records.
 */
export function buildGroundedAnswer(
  question: string,
  balls: PersistedBall[],
  currentInnings: number,
  options?: { target?: number | null; cycleNumber?: number },
): string | null {
  const ctx = extractGroundedContext(question, balls, currentInnings, options);
  return ctx ? ctx.deterministicAnswer : INSUFFICIENT_DATA_MESSAGE;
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

  constructor(apiKey: string, model = "gemini-2.5-flash") {
    this.client = new GoogleGenAI({ apiKey });
    this.model = model;
  }

  isConfigured(): boolean {
    return true;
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

  async answerMatchQuestion(
    question: string,
    balls: PersistedBall[],
    currentInnings: number,
    options?: { target?: number | null; cycleNumber?: number },
  ): Promise<string> {
    const ctx = extractGroundedContext(question, balls, currentInnings, options);
    // Refuse BEFORE calling Gemini when data is missing or unsupported.
    if (!ctx) return INSUFFICIENT_DATA_MESSAGE;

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
      if (!candidate) return ctx.deterministicAnswer;
      // Reject hallucinated numbers by falling back to deterministic grounded answer.
      if (!validateNumericGrounding(candidate, ctx.allowedNumbers)) {
        return ctx.deterministicAnswer;
      }
      return candidate;
    } catch {
      return ctx.deterministicAnswer;
    }
  }

  async generateInningsSummary(facts: InningsSummaryFacts): Promise<InningsSummaryOutput> {
    const fallback = buildDeterministicInningsSummary(facts);
    try {
      const allowed = new Set<string>(
        collectNumbers(JSON.stringify(facts)),
      );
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

  answerMatchQuestion(
    question: string,
    balls: PersistedBall[],
    currentInnings: number,
    options?: { target?: number | null; cycleNumber?: number },
  ): Promise<string> {
    return Promise.resolve(
      buildGroundedAnswer(question, balls, currentInnings, options) ?? INSUFFICIENT_DATA_MESSAGE,
    );
  }

  generateInningsSummary(facts: InningsSummaryFacts): Promise<InningsSummaryOutput> {
    return Promise.resolve(buildDeterministicInningsSummary(facts));
  }
}

export { deriveInningsSummaryFacts };
