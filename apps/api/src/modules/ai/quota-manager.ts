import type { ClassifiedGeminiError } from "./provider.js";

export type AiFeature = "moderation" | "ask_match" | "innings_summary" | "commentary";

export interface AiQuotaConfig {
  model: string;
  dailyLimit: number;
  interactiveReserve: number;
  commentaryEnabled: boolean;
}

export interface AiQuotaStatusSnapshot {
  model: string;
  commentaryEnabled: boolean;
  circuitBreaker: {
    state: "closed" | "open";
    openUntil: string | null;
    lastErrorCategory: string | null;
    lastErrorStatus: number | null;
  };
  budget: {
    quotaDate: string;
    dailyLimit: number;
    interactiveReserve: number;
    usedToday: number;
    remainingToday: number;
  };
  requestsByFeature: Record<AiFeature, number>;
  fallbackCount: number;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Parses provider retry delays from Gemini error text (e.g., "retry in 42s" or "retryDelay: '15s'").
 */
export function parseRetryDelayMs(rawMessage: string, fallbackMs: number): number {
  const match = rawMessage.match(/retry(?:\s+in|Delay["']?\s*[:=]\s*["']?)\s*(\d+(?:\.\d+)?)\s*(ms|s|m|h)?/i);
  if (!match) return fallbackMs;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value <= 0) return fallbackMs;
  const unit = (match[2] ?? "s").toLowerCase();
  if (unit === "ms") return Math.ceil(value);
  if (unit === "m") return Math.ceil(value * 60_000);
  if (unit === "h") return Math.ceil(value * 3_600_000);
  return Math.ceil(value * 1000);
}

/**
 * Centralized AI request budget and circuit breaker.
 * Protects high-priority interactive features (moderation, Ask Match) from being starved
 * by background ball-by-ball commentary.
 */
export class AiQuotaManager {
  private quotaDate = todayUtc();
  private usedToday = 0;
  private openUntilMs = 0;
  private lastErrorCategory: string | null = null;
  private lastErrorStatus: number | null = null;
  private lastSuccessAt: string | null = null;
  private lastFailureAt: string | null = null;
  private fallbackCount = 0;
  private requestsByFeature: Record<AiFeature, number> = {
    moderation: 0,
    ask_match: 0,
    innings_summary: 0,
    commentary: 0,
  };

  constructor(private readonly config: AiQuotaConfig) {}

  private rollDateIfNeeded(nowMs = Date.now()): void {
    const today = new Date(nowMs).toISOString().slice(0, 10);
    if (today !== this.quotaDate) {
      this.quotaDate = today;
      this.usedToday = 0;
      this.requestsByFeature = {
        moderation: 0,
        ask_match: 0,
        innings_summary: 0,
        commentary: 0,
      };
    }
  }

  canRequest(
    feature: AiFeature,
    nowMs = Date.now(),
  ): { allowed: boolean; reason?: string } {
    this.rollDateIfNeeded(nowMs);

    if (feature === "commentary" && !this.config.commentaryEnabled) {
      return { allowed: false, reason: "Background Gemini commentary is disabled by budget policy." };
    }

    if (this.openUntilMs > nowMs) {
      return {
        allowed: false,
        reason: `AI circuit breaker open until ${new Date(this.openUntilMs).toISOString()}.`,
      };
    }

    const remaining = Math.max(0, this.config.dailyLimit - this.usedToday);
    if (remaining <= 0) {
      return { allowed: false, reason: "Daily Gemini request budget exhausted." };
    }

    // Reserve capacity strictly for interactive features (moderation & Ask Match).
    if (feature === "commentary" && remaining <= this.config.interactiveReserve) {
      return {
        allowed: false,
        reason: "Remaining Gemini budget is reserved for moderation and Ask Match.",
      };
    }

    if (feature === "innings_summary" && remaining <= Math.floor(this.config.interactiveReserve / 2)) {
      return {
        allowed: false,
        reason: "Remaining Gemini budget is reserved for moderation and Ask Match.",
      };
    }

    return { allowed: true };
  }

  recordAttempt(feature: AiFeature, nowMs = Date.now()): void {
    this.rollDateIfNeeded(nowMs);
    this.usedToday += 1;
    this.requestsByFeature[feature] += 1;
  }

  recordSuccess(nowMs = Date.now()): void {
    this.lastSuccessAt = new Date(nowMs).toISOString();
    this.lastErrorCategory = null;
    this.lastErrorStatus = null;
    this.openUntilMs = 0;
  }

  recordFailure(
    classified: ClassifiedGeminiError,
    rawMessage = "",
    nowMs = Date.now(),
  ): void {
    this.lastFailureAt = new Date(nowMs).toISOString();
    this.lastErrorCategory = classified.category;
    this.lastErrorStatus = classified.status;

    if (classified.category === "rate_limited") {
      const cooldownMs = parseRetryDelayMs(rawMessage, 15 * 60_000);
      this.openUntilMs = Math.max(this.openUntilMs, nowMs + cooldownMs);
    } else if (
      classified.category === "auth_error" ||
      classified.category === "model_not_found"
    ) {
      // Stop hammering broken credentials/model for 30 minutes.
      this.openUntilMs = Math.max(this.openUntilMs, nowMs + 30 * 60_000);
    } else if (classified.category === "upstream_unavailable") {
      this.openUntilMs = Math.max(this.openUntilMs, nowMs + 60_000);
    }
  }

  recordFallback(): void {
    this.fallbackCount += 1;
  }

  getStatus(nowMs = Date.now()): AiQuotaStatusSnapshot {
    this.rollDateIfNeeded(nowMs);
    const isOpen = this.openUntilMs > nowMs;
    return {
      model: this.config.model,
      commentaryEnabled: this.config.commentaryEnabled,
      circuitBreaker: {
        state: isOpen ? "open" : "closed",
        openUntil: isOpen ? new Date(this.openUntilMs).toISOString() : null,
        lastErrorCategory: this.lastErrorCategory,
        lastErrorStatus: this.lastErrorStatus,
      },
      budget: {
        quotaDate: this.quotaDate,
        dailyLimit: this.config.dailyLimit,
        interactiveReserve: this.config.interactiveReserve,
        usedToday: this.usedToday,
        remainingToday: Math.max(0, this.config.dailyLimit - this.usedToday),
      },
      requestsByFeature: { ...this.requestsByFeature },
      fallbackCount: this.fallbackCount,
      lastSuccessAt: this.lastSuccessAt,
      lastFailureAt: this.lastFailureAt,
    };
  }
}
