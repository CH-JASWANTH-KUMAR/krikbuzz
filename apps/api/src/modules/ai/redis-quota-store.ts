import type { Redis } from "ioredis";
import type { ClassifiedGeminiError } from "./provider.js";
import { parseRetryDelayMs, type AiFeature, type AiQuotaConfig } from "./quota-manager.js";

const DAILY_TTL_SECONDS = 48 * 60 * 60;

/**
 * Atomic Lua script that checks circuit-breaker cooldown, enforces daily limit
 * and interactive reserve rules, and increments both total and per-feature counters
 * in a single round-trip so concurrent API instances cannot exceed the budget.
 */
const TRY_RESERVE_LUA = `
local totalKey = KEYS[1]
local featuresKey = KEYS[2]
local circuitKey = KEYS[3]

local feature = ARGV[1]
local nowMs = tonumber(ARGV[2])
local dailyLimit = tonumber(ARGV[3])
local reserve = tonumber(ARGV[4])
local commentaryEnabled = ARGV[5] == "1"
local ttl = tonumber(ARGV[6])

if feature == "commentary" and not commentaryEnabled then
  return {0, "commentary_disabled"}
end

local openUntil = tonumber(redis.call("GET", circuitKey) or "0")
if openUntil > nowMs then
  return {0, "circuit_open"}
end

local used = tonumber(redis.call("GET", totalKey) or "0")
local remaining = dailyLimit - used
if remaining <= 0 then
  return {0, "daily_exhausted"}
end

if feature == "commentary" and remaining <= reserve then
  return {0, "reserved_for_interactive"}
end

if feature == "innings_summary" and remaining <= math.floor(reserve / 2) then
  return {0, "reserved_for_interactive"}
end

local nextUsed = redis.call("INCR", totalKey)
if nextUsed == 1 then
  redis.call("EXPIRE", totalKey, ttl)
end

redis.call("HINCRBY", featuresKey, feature, 1)
redis.call("EXPIRE", featuresKey, ttl)

return {1, tostring(dailyLimit - nextUsed)}
`;

/**
 * Atomic Lua script ensuring concurrent failures never shorten an existing longer cooldown.
 */
const OPEN_CIRCUIT_LUA = `
local circuitKey = KEYS[1]
local errKey = KEYS[2]
local candidateMs = tonumber(ARGV[1])
local category = ARGV[2]
local status = ARGV[3]
local nowIso = ARGV[4]
local ttlSec = tonumber(ARGV[5])

local currentMs = tonumber(redis.call("GET", circuitKey) or "0")
local nextMs = math.max(currentMs, candidateMs)
redis.call("SET", circuitKey, tostring(nextMs), "EX", ttlSec)
redis.call("HSET", errKey, "category", category, "status", status, "at", nowIso)
redis.call("EXPIRE", errKey, 86400)
return tostring(nextMs)
`;

function sanitizeNamespace(ns: string): string {
  return ns.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_") || "development";
}

export interface ReserveResult {
  allowed: boolean;
  reason?: string;
  remainingToday?: number;
}

export interface SharedQuotaSnapshot {
  model: string;
  quotaDate: string;
  dailyLimit: number;
  interactiveReserve: number;
  usedToday: number;
  remainingToday: number;
  requestsByFeature: Record<AiFeature, number>;
  fallbackCount: number;
  circuitBreaker: {
    state: "closed" | "open";
    openUntil: string | null;
    lastErrorCategory: string | null;
    lastErrorStatus: number | null;
  };
}

/**
 * Redis-backed distributed Gemini quota & circuit-breaker store.
 * Fails CLOSED when Redis is unavailable so instances never assume full quota.
 */
export class RedisAiQuotaStore {
  private readonly ns: string;

  constructor(
    private readonly redis: Redis,
    private readonly config: AiQuotaConfig,
    namespace = "development",
  ) {
    this.ns = sanitizeNamespace(namespace);
  }

  private keys(dateStr: string) {
    const prefix = `krikbuzz:${this.ns}:ai`;
    return {
      total: `${prefix}:quota:${dateStr}:total`,
      features: `${prefix}:quota:${dateStr}:features`,
      circuit: `${prefix}:circuit:open_until_ms`,
      lastError: `${prefix}:circuit:last_error`,
    };
  }

  async tryReserve(feature: AiFeature, nowMs = Date.now()): Promise<ReserveResult> {
    const dateStr = new Date(nowMs).toISOString().slice(0, 10);
    const k = this.keys(dateStr);

    try {
      const res = (await this.redis.eval(
        TRY_RESERVE_LUA,
        3,
        k.total,
        k.features,
        k.circuit,
        feature,
        String(nowMs),
        String(this.config.dailyLimit),
        String(this.config.interactiveReserve),
        this.config.commentaryEnabled ? "1" : "0",
        String(DAILY_TTL_SECONDS),
      )) as [number, string];

      const [ok, detail] = res;
      if (ok === 1) {
        return { allowed: true, remainingToday: Math.max(0, Number(detail)) };
      }
      return { allowed: false, reason: detail };
    } catch {
      // Fail closed: do NOT silently assume full Gemini quota when Redis is unreachable.
      return { allowed: false, reason: "redis_unavailable" };
    }
  }

  async recordFailure(
    classified: ClassifiedGeminiError,
    rawMessage = "",
    nowMs = Date.now(),
  ): Promise<void> {
    const dateStr = new Date(nowMs).toISOString().slice(0, 10);
    const k = this.keys(dateStr);

    let cooldownMs = 0;
    if (classified.category === "rate_limited") {
      cooldownMs = parseRetryDelayMs(rawMessage, 15 * 60_000);
    } else if (
      classified.category === "auth_error" ||
      classified.category === "model_not_found"
    ) {
      cooldownMs = 30 * 60_000;
    } else if (classified.category === "upstream_unavailable") {
      cooldownMs = 60_000;
    }

    if (cooldownMs <= 0) return;

    const ttlSec = Math.max(60, Math.ceil(cooldownMs / 1000) + 60);
    try {
      await this.redis.eval(
        OPEN_CIRCUIT_LUA,
        2,
        k.circuit,
        k.lastError,
        String(nowMs + cooldownMs),
        classified.category,
        String(classified.status ?? ""),
        new Date(nowMs).toISOString(),
        String(ttlSec),
      );
    } catch {
      // Fail-closed behavior is enforced on subsequent tryReserve calls.
    }
  }

  async recordFallback(nowMs = Date.now()): Promise<void> {
    const dateStr = new Date(nowMs).toISOString().slice(0, 10);
    const k = this.keys(dateStr);
    try {
      await this.redis.hincrby(k.features, "fallbacks", 1);
      await this.redis.expire(k.features, DAILY_TTL_SECONDS);
    } catch {
      // Best-effort metric.
    }
  }

  async getSnapshot(nowMs = Date.now()): Promise<SharedQuotaSnapshot> {
    const dateStr = new Date(nowMs).toISOString().slice(0, 10);
    const k = this.keys(dateStr);
    const [rawUsed, features, rawOpenUntil, errHash] = await Promise.all([
      this.redis.get(k.total),
      this.redis.hgetall(k.features),
      this.redis.get(k.circuit),
      this.redis.hgetall(k.lastError),
    ]);

    const usedToday = Number(rawUsed ?? 0);
    const openUntilMs = Number(rawOpenUntil ?? 0);
    const isOpen = openUntilMs > nowMs;

    return {
      model: this.config.model,
      quotaDate: dateStr,
      dailyLimit: this.config.dailyLimit,
      interactiveReserve: this.config.interactiveReserve,
      usedToday,
      remainingToday: Math.max(0, this.config.dailyLimit - usedToday),
      requestsByFeature: {
        moderation: Number(features.moderation ?? 0),
        ask_match: Number(features.ask_match ?? 0),
        innings_summary: Number(features.innings_summary ?? 0),
        commentary: Number(features.commentary ?? 0),
      },
      fallbackCount: Number(features.fallbacks ?? 0),
      circuitBreaker: {
        state: isOpen ? "open" : "closed",
        openUntil: isOpen ? new Date(openUntilMs).toISOString() : null,
        lastErrorCategory: errHash.category || null,
        lastErrorStatus: errHash.status ? Number(errHash.status) : null,
      },
    };
  }
}
