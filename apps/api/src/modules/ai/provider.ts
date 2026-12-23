import { GoogleGenAI } from "@google/genai";
import {
  deriveInningsScore,
  deriveTopScorer,
  type PersistedBall,
} from "../matches/scoring.js";

export interface ModerationResult {
  allowed: boolean;
  reason?: string;
}

export interface AiProvider {
  isConfigured(): boolean;
  moderateMessage(text: string): Promise<ModerationResult>;
  generateBallCommentary(ball: PersistedBall): Promise<string>;
  answerMatchQuestion(question: string, balls: PersistedBall[], currentInnings: number): Promise<string>;
}

export const INSUFFICIENT_DATA_MESSAGE =
  "Insufficient stored match data to answer that question.";

/**
 * Deterministic fact-grounding check used BEFORE calling any LLM.
 * Prevents hallucinating statistics or answering outside stored match records.
 */
export function buildGroundedAnswer(
  question: string,
  balls: PersistedBall[],
  currentInnings: number,
): string | null {
  if (balls.length === 0) return INSUFFICIENT_DATA_MESSAGE;

  const q = question.toLowerCase();
  const inningsScore = deriveInningsScore(balls, currentInnings);

  if (q.includes("top scorer") || q.includes("highest scorer") || q.includes("most runs")) {
    const top = deriveTopScorer(balls);
    if (!top) return INSUFFICIENT_DATA_MESSAGE;
    return `${top.name} is the top scorer with ${top.runs} runs off ${top.balls} balls based on stored match records.`;
  }

  if (q.includes("run rate")) {
    return `Current run rate for innings ${currentInnings} is ${inningsScore.runRate.toFixed(2)} (${inningsScore.runs}/${inningsScore.wickets} in ${inningsScore.overs} overs).`;
  }

  if (q.includes("wicket")) {
    return `${inningsScore.wickets} wicket${inningsScore.wickets === 1 ? "" : "s"} have fallen in innings ${currentInnings} according to stored deliveries.`;
  }

  if (q.includes("previous over") || q.includes("last over")) {
    const maxOver = Math.max(
      ...balls.filter((b) => b.inningsNumber === currentInnings).map((b) => b.overNumber),
      0,
    );
    const targetOver = maxOver > 1 ? maxOver - 1 : maxOver;
    const overBalls = balls.filter(
      (b) => b.inningsNumber === currentInnings && b.overNumber === targetOver,
    );
    if (overBalls.length === 0) return INSUFFICIENT_DATA_MESSAGE;
    const runs = overBalls.reduce((sum, b) => sum + b.totalRuns, 0);
    const wickets = overBalls.filter((b) => b.isWicket).length;
    return `Over ${targetOver} produced ${runs} run${runs === 1 ? "" : "s"} and ${wickets} wicket${wickets === 1 ? "" : "s"}.`;
  }

  if (q.includes("currently batting") || q.includes("last batter")) {
    const latest = balls[balls.length - 1];
    if (!latest) return INSUFFICIENT_DATA_MESSAGE;
    return `Latest recorded delivery featured ${latest.batterName} facing ${latest.bowlerName} (over ${latest.overNumber}.${latest.legalBallInOver}).`;
  }

  return INSUFFICIENT_DATA_MESSAGE;
}

export class GeminiAiProvider implements AiProvider {
  private readonly client: GoogleGenAI;
  private readonly model: string;

  constructor(apiKey: string, model = "gemini-2.0-flash") {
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

  answerMatchQuestion(
    question: string,
    balls: PersistedBall[],
    currentInnings: number,
  ): Promise<string> {
    // Grounding-first: derive numbers deterministically from stored DB rows.
    const grounded = buildGroundedAnswer(question, balls, currentInnings);
    return Promise.resolve(grounded ?? INSUFFICIENT_DATA_MESSAGE);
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
    // Explicitly opt-in dev fallback ONLY when ALLOW_DEV_MODERATION_FALLBACK=true
    const abusive = /\b(idiot|stupid|hate|kill|abuse)\b/i.test(text);
    return Promise.resolve(
      abusive
        ? { allowed: false, reason: "Message blocked by development moderation filter." }
        : { allowed: true },
    );
  }

  generateBallCommentary(ball: PersistedBall): Promise<string> {
    if (ball.isWicket) {
      return Promise.resolve(
        `Wicket! ${ball.bowlerName} dismisses ${ball.dismissedBatter ?? ball.batterName}.`,
      );
    }
    if (ball.extraType === "wide") {
      return Promise.resolve(`Wide ball from ${ball.bowlerName}; ${ball.totalRuns} extra run(s).`);
    }
    if (ball.extraType === "no_ball") {
      return Promise.resolve(`No-ball from ${ball.bowlerName}; ${ball.totalRuns} run(s) added.`);
    }
    if (ball.runsBatter === 6) {
      return Promise.resolve(`${ball.batterName} strikes ${ball.bowlerName} for six runs.`);
    }
    if (ball.runsBatter === 4) {
      return Promise.resolve(`${ball.batterName} hits ${ball.bowlerName} for four runs.`);
    }
    return Promise.resolve(
      `${ball.bowlerName} to ${ball.batterName}: ${ball.totalRuns} run${ball.totalRuns === 1 ? "" : "s"}.`,
    );
  }

  answerMatchQuestion(
    question: string,
    balls: PersistedBall[],
    currentInnings: number,
  ): Promise<string> {
    return Promise.resolve(
      buildGroundedAnswer(question, balls, currentInnings) ?? INSUFFICIENT_DATA_MESSAGE,
    );
  }
}
