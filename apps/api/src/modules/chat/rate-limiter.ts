/**
 * Sliding-window per-user rate limiter (default: max 5 messages per 10 seconds).
 */
export class ChatRateLimiter {
  private readonly timestamps = new Map<string, number[]>();

  constructor(
    private readonly maxMessages = 5,
    private readonly windowMs = 10_000,
  ) {}

  allow(userId: string, now = Date.now()): boolean {
    const existing = this.timestamps.get(userId) ?? [];
    const recent = existing.filter((ts) => now - ts < this.windowMs);
    if (recent.length >= this.maxMessages) {
      this.timestamps.set(userId, recent);
      return false;
    }
    recent.push(now);
    this.timestamps.set(userId, recent);
    return true;
  }
}
