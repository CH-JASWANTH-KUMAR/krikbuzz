import { randomUUID } from "node:crypto";
import type { Redis } from "ioredis";
import type { ProviderQuotaInfo } from "../models/normalized-cricket-data.js";
import type { QuotaStatusSnapshot } from "./cricket-data-quota.service.js";

const ROLLING_WINDOW_MS = 24 * 60 * 60 * 1000;
const KEY_TTL_SECONDS = 48 * 60 * 60;

/**
 * Atomic Lua script implementing a rolling 24-hour CricketData hit budget across
 * all API instances. Prunes expired entries, checks shared backoff, reconciles
 * provider-reported hitsToday, enforces reserveHits, and reserves `cost` hits
 * atomically in a single round-trip.
 */
const TRY_RESERVE_LUA = `
local hitsKey = KEYS[1]
local providerKey = KEYS[2]
local backoffKey = KEYS[3]

local nowMs = tonumber(ARGV[1])
local windowStartMs = tonumber(ARGV[2])
local hardLimit = tonumber(ARGV[3])
local reserveHits = tonumber(ARGV[4])
local cost = tonumber(ARGV[5])
local ttlSec = tonumber(ARGV[6])
local memberPrefix = ARGV[7]

local backoffUntil = tonumber(redis.call("GET", backoffKey) or "0")
if backoffUntil > nowMs then
  return {0, "backoff_active", tostring(backoffUntil)}
end

redis.call("ZREMRANGEBYSCORE", hitsKey, "-inf", windowStartMs)
local rollingUsed = redis.call("ZCARD", hitsKey)

local provToday = tonumber(redis.call("HGET", providerKey, "hitsToday") or "-1")
local provLimit = tonumber(redis.call("HGET", providerKey, "hitsLimit") or "-1")
local provAt = tonumber(redis.call("HGET", providerKey, "reconciledAtMs") or "0")

local effectiveHard = hardLimit
if provLimit > 0 and provLimit < effectiveHard then
  effectiveHard = provLimit
end
local usableLimit = math.max(0, effectiveHard - reserveHits)

local effectiveUsed = rollingUsed
if provToday >= 0 and (nowMs - provAt) < 86400000 and provToday > effectiveUsed then
  effectiveUsed = provToday
end

if effectiveUsed + cost > usableLimit then
  return {0, "quota_exhausted", tostring(math.max(0, usableLimit - effectiveUsed))}
end

for i = 1, cost do
  redis.call("ZADD", hitsKey, nowMs, memberPrefix .. ":" .. i)
end
redis.call("EXPIRE", hitsKey, ttlSec)

local nextUsed = math.max(rollingUsed + cost, (provToday >= 0 and (nowMs - provAt) < 86400000) and provToday or 0)
return {1, "ok", tostring(math.max(0, usableLimit - nextUsed))}
`;

/**
 * Atomic Lua script ensuring concurrent failures never shorten an existing backoff.
 */
const RECORD_BACKOFF_LUA = `
local backoffKey = KEYS[1]
local metaKey = KEYS[2]

local candidateMs = tonumber(ARGV[1])
local errMsg = ARGV[2]
local ttlSec = tonumber(ARGV[3])

local currentMs = tonumber(redis.call("GET", backoffKey) or "0")
local nextMs = math.max(currentMs, candidateMs)
redis.call("SET", backoffKey, tostring(nextMs), "EX", ttlSec)
redis.call("HSET", metaKey, "lastError", errMsg)
redis.call("EXPIRE", metaKey, ttlSec)
return tostring(nextMs)
`;

function sanitizeNamespace(ns: string): string {
  return ns.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_") || "development";
}

export interface ReserveCricketQuotaResult {
  allowed: boolean;
  reason?: string;
  estimatedRemaining?: number;
  backoffUntil?: string | null;
}

/**
 * Computes a conservative paced refresh interval (ms) that distributes remaining
 * daily budget across the rolling 24-hour window, slowing down automatically as
 * quota becomes scarce while never promising an interval the budget cannot sustain.
 */
export function computePacedIntervalMs(params: {
  remainingBudget: number;
  usableDailyLimit: number;
  estimatedCostPerSync: number;
  minIntervalMs: number;
  maxIntervalMs?: number;
}): number {
  const maxMs = params.maxIntervalMs ?? 6 * 60 * 60 * 1000;
  const cost = Math.max(1, params.estimatedCostPerSync);
  if (params.remainingBudget < cost) return maxMs;

  const sustainableSyncs = Math.max(1, Math.floor(params.remainingBudget / cost));
  const pacedMs = Math.ceil(ROLLING_WINDOW_MS / sustainableSyncs);

  // Slow down further when less than 25% of usable daily budget remains.
  const scarcityRatio =
    params.usableDailyLimit > 0 ? params.remainingBudget / params.usableDailyLimit : 0;
  const multiplier = scarcityRatio < 0.15 ? 2 : scarcityRatio < 0.3 ? 1.5 : 1;

  return Math.min(maxMs, Math.max(params.minIntervalMs, Math.round(pacedMs * multiplier)));
}

export class RedisCricketQuotaStore {
  private readonly prefix: string;

  constructor(
    private readonly redis: Redis,
    private readonly provider: string,
    private readonly dailyHardLimit: number,
    private readonly reserveHits: number,
    namespace = "production",
    private readonly nowFn: () => number = () => Date.now(),
  ) {
    this.prefix = `krikbuzz:${sanitizeNamespace(namespace)}:cricketdata:${sanitizeNamespace(provider)}`;
  }

  private keys() {
    return {
      hits: `${this.prefix}:hits_zset`,
      provider: `${this.prefix}:provider_hits`,
      backoff: `${this.prefix}:backoff_until_ms`,
      meta: `${this.prefix}:meta`,
      schedulerLock: `${this.prefix}:scheduler_lock`,
    };
  }

  async tryReserve(cost = 1): Promise<ReserveCricketQuotaResult> {
    const k = this.keys();
    const nowMs = this.nowFn();
    const windowStartMs = nowMs - ROLLING_WINDOW_MS;
    const memberPrefix = `${nowMs}:${randomUUID().slice(0, 8)}`;

    const raw = (await this.redis.eval(
      TRY_RESERVE_LUA,
      3,
      k.hits,
      k.provider,
      k.backoff,
      String(nowMs),
      String(windowStartMs),
      String(this.dailyHardLimit),
      String(this.reserveHits),
      String(Math.max(1, cost)),
      String(KEY_TTL_SECONDS),
      memberPrefix,
    )) as [number, string, string];

    const allowed = raw[0] === 1;
    const reason = raw[1];
    const value = Number(raw[2]);

    if (allowed) {
      return { allowed: true, estimatedRemaining: Number.isFinite(value) ? value : 0 };
    }
    if (reason === "backoff_active") {
      return {
        allowed: false,
        reason: `Provider backoff active until ${new Date(value).toISOString()}`,
        backoffUntil: new Date(value).toISOString(),
      };
    }
    return {
      allowed: false,
      reason: `Rolling 24h quota safeguard reached (${this.reserveHits} hits reserved; request cost ${cost}).`,
      estimatedRemaining: Number.isFinite(value) ? value : 0,
    };
  }

  async recordSuccess(quota?: ProviderQuotaInfo): Promise<void> {
    const k = this.keys();
    const nowMs = this.nowFn();
    const nowIso = new Date(nowMs).toISOString();

    const pipeline = this.redis.pipeline();
    pipeline.del(k.backoff);
    pipeline.hset(k.meta, "lastSuccessAt", nowIso, "lastError", "", "consecutiveFailures", "0");
    pipeline.expire(k.meta, KEY_TTL_SECONDS);

    if (typeof quota?.hitsToday === "number" || typeof quota?.hitsLimit === "number") {
      const fields: Record<string, string> = { reconciledAtMs: String(nowMs) };
      if (typeof quota.hitsToday === "number") fields.hitsToday = String(quota.hitsToday);
      if (typeof quota.hitsLimit === "number") fields.hitsLimit = String(quota.hitsLimit);
      pipeline.hset(k.provider, fields);
      pipeline.expire(k.provider, KEY_TTL_SECONDS);
    }

    await pipeline.exec();
  }

  async recordFailure(safeMessage: string, isRateLimit = false): Promise<void> {
    const k = this.keys();
    const nowMs = this.nowFn();
    const failures = await this.redis.hincrby(k.meta, "consecutiveFailures", 1);
    const delayMs = isRateLimit
      ? Math.max(15 * 60 * 1000, Math.min(30 * 60 * 1000, 15 * 60 * 1000 * failures))
      : Math.min(30_000 * 2 ** Math.max(0, failures - 1), 30 * 60 * 1000);
    const candidateMs = nowMs + delayMs;

    await this.redis.eval(
      RECORD_BACKOFF_LUA,
      2,
      k.backoff,
      k.meta,
      String(candidateMs),
      safeMessage.slice(0, 240),
      String(KEY_TTL_SECONDS),
    );
  }

  async acquireSchedulerLock(holderId: string, ttlMs: number): Promise<boolean> {
    const k = this.keys();
    const res = await this.redis.set(k.schedulerLock, holderId, "PX", Math.max(5_000, ttlMs), "NX");
    if (res === "OK") return true;
    const current = await this.redis.get(k.schedulerLock);
    if (current === holderId) {
      await this.redis.pexpire(k.schedulerLock, Math.max(5_000, ttlMs));
      return true;
    }
    return false;
  }

  async releaseSchedulerLock(holderId: string): Promise<void> {
    const k = this.keys();
    const current = await this.redis.get(k.schedulerLock);
    if (current === holderId) {
      await this.redis.del(k.schedulerLock);
    }
  }

  async getStatus(): Promise<QuotaStatusSnapshot> {
    const k = this.keys();
    const nowMs = this.nowFn();
    const windowStartMs = nowMs - ROLLING_WINDOW_MS;

    await this.redis.zremrangebyscore(k.hits, "-inf", windowStartMs);
    const [rollingUsed, prov, meta, backoffRaw] = await Promise.all([
      this.redis.zcard(k.hits),
      this.redis.hgetall(k.provider),
      this.redis.hgetall(k.meta),
      this.redis.get(k.backoff),
    ]);

    const provAt = Number(prov.reconciledAtMs ?? "0");
    const provFresh = nowMs - provAt < ROLLING_WINDOW_MS;
    const providerHitsToday =
      provFresh && prov.hitsToday !== undefined ? Number(prov.hitsToday) : null;
    const providerHitsLimit =
      provFresh && prov.hitsLimit !== undefined ? Number(prov.hitsLimit) : null;

    const effectiveHard =
      providerHitsLimit !== null && providerHitsLimit > 0
        ? Math.min(this.dailyHardLimit, providerHitsLimit)
        : this.dailyHardLimit;
    const usable = Math.max(0, effectiveHard - this.reserveHits);
    const effectiveUsed = Math.max(rollingUsed, providerHitsToday ?? 0);
    const backoffMs = Number(backoffRaw ?? "0");

    return {
      provider: this.provider,
      quotaDate: new Date(nowMs).toISOString().slice(0, 10),
      dailyHardLimit: this.dailyHardLimit,
      reserveHits: this.reserveHits,
      usableDailyLimit: usable,
      hitsUsedToday: rollingUsed,
      providerHitsToday,
      providerHitsLimit,
      estimatedRemaining: Math.max(0, usable - effectiveUsed),
      quotaExhausted: effectiveUsed >= usable,
      backoffUntil: backoffMs > nowMs ? new Date(backoffMs).toISOString() : null,
      lastSuccessAt: meta.lastSuccessAt || null,
      lastError: meta.lastError || null,
      rollingWindowHours: 24,
      reserveProtecting: effectiveUsed >= usable,
      sharedRedis: true,
    };
  }
}
