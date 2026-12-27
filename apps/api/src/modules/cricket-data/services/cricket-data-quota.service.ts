import type { ProviderQuotaInfo } from "../models/normalized-cricket-data.js";

export interface QuotaStatusSnapshot {
  provider: string;
  quotaDate: string;
  dailyHardLimit: number;
  reserveHits: number;
  usableDailyLimit: number;
  hitsUsedToday: number;
  providerHitsToday: number | null;
  providerHitsLimit: number | null;
  estimatedRemaining: number;
  quotaExhausted: boolean;
  backoffUntil: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  rollingWindowHours?: number;
  reserveProtecting?: boolean;
  sharedRedis?: boolean;
}

export class CricketDataQuotaService {
  private quotaDate: string;
  private hitsUsedToday = 0;
  private providerHitsToday: number | null = null;
  private providerHitsLimit: number | null = null;
  private consecutiveFailures = 0;
  private backoffUntilMs = 0;
  private lastSuccessAt: string | null = null;
  private lastError: string | null = null;

  constructor(
    private readonly provider: string,
    private readonly dailyHardLimit: number,
    private readonly reserveHits: number,
    private readonly nowFn: () => number = () => Date.now(),
  ) {
    this.quotaDate = this.todayUtc();
  }

  private todayUtc(): string {
    return new Date(this.nowFn()).toISOString().slice(0, 10);
  }

  private rollDateIfNeeded(): void {
    const today = this.todayUtc();
    if (today !== this.quotaDate) {
      this.quotaDate = today;
      this.hitsUsedToday = 0;
      this.providerHitsToday = null;
      this.consecutiveFailures = 0;
      this.backoffUntilMs = 0;
      this.lastError = null;
    }
  }

  private usableLimit(): number {
    const effectiveHard =
      this.providerHitsLimit !== null
        ? Math.min(this.dailyHardLimit, this.providerHitsLimit)
        : this.dailyHardLimit;
    return Math.max(0, effectiveHard - this.reserveHits);
  }

  private effectiveUsed(): number {
    return Math.max(this.hitsUsedToday, this.providerHitsToday ?? 0);
  }

  canRequest(cost = 1): { allowed: boolean; reason?: string } {
    this.rollDateIfNeeded();
    const now = this.nowFn();
    if (now < this.backoffUntilMs) {
      return {
        allowed: false,
        reason: `Provider backoff active until ${new Date(this.backoffUntilMs).toISOString()}`,
      };
    }
    if (this.effectiveUsed() + cost > this.usableLimit()) {
      return {
        allowed: false,
        reason: `Daily quota safeguard reached (${this.effectiveUsed()}/${this.usableLimit()} usable hits; ${this.reserveHits} reserved; request cost ${cost}).`,
      };
    }
    return { allowed: true };
  }

  recordAttempt(cost = 1): void {
    this.rollDateIfNeeded();
    this.hitsUsedToday += cost;
  }

  recordSuccess(quota?: ProviderQuotaInfo): void {
    this.rollDateIfNeeded();
    this.consecutiveFailures = 0;
    this.backoffUntilMs = 0;
    this.lastSuccessAt = new Date(this.nowFn()).toISOString();
    this.lastError = null;
    if (typeof quota?.hitsToday === "number") this.providerHitsToday = quota.hitsToday;
    if (typeof quota?.hitsLimit === "number") this.providerHitsLimit = quota.hitsLimit;
  }

  recordFailure(safeMessage: string): void {
    this.rollDateIfNeeded();
    this.consecutiveFailures += 1;
    this.lastError = safeMessage;
    // Exponential backoff capped at 30 minutes
    const delayMs = Math.min(30_000 * 2 ** (this.consecutiveFailures - 1), 30 * 60_000);
    this.backoffUntilMs = this.nowFn() + delayMs;
  }

  getStatus(): QuotaStatusSnapshot {
    this.rollDateIfNeeded();
    const usable = this.usableLimit();
    const used = this.effectiveUsed();
    return {
      provider: this.provider,
      quotaDate: this.quotaDate,
      dailyHardLimit: this.dailyHardLimit,
      reserveHits: this.reserveHits,
      usableDailyLimit: usable,
      hitsUsedToday: this.hitsUsedToday,
      providerHitsToday: this.providerHitsToday,
      providerHitsLimit: this.providerHitsLimit,
      estimatedRemaining: Math.max(0, usable - used),
      quotaExhausted: used >= usable,
      backoffUntil: this.backoffUntilMs > this.nowFn() ? new Date(this.backoffUntilMs).toISOString() : null,
      lastSuccessAt: this.lastSuccessAt,
      lastError: this.lastError,
    };
  }
}
