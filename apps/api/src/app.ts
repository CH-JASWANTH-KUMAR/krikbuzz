import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import cors from "cors";
import express, { type Express } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { z } from "zod";
import {
  askMatchSchema,
  createChatSchema,
  createPredictionSchema,
  healthResponseSchema,
  loginRequestSchema,
  signupRequestSchema,
  simulateRequestSchema,
  sinceQuerySchema,
} from "@krikbuzz/shared";
import type { Env } from "./config/env.js";
import { createErrorHandler, notFoundHandler } from "./middleware/error-handler.js";
import {
  buildGroundedMatchContext,
  classifyGeminiError,
  INSUFFICIENT_DATA_MESSAGE,
  UnavailableAiProvider,
  type AiProvider,
} from "./modules/ai/provider.js";
import type { AiQuotaManager } from "./modules/ai/quota-manager.js";
import type { RedisAiQuotaStore } from "./modules/ai/redis-quota-store.js";
import { signAccessToken } from "./modules/auth/jwt.js";
import {
  createRequireAuth,
  requireRole,
  type AuthenticatedRequest,
} from "./modules/auth/middleware.js";
import { ChatRateLimiter } from "./modules/chat/rate-limiter.js";
import type { CricketDataService } from "./modules/cricket-data/services/cricket-data.service.js";
import {
  followItemSchema,
  followKindSchema,
  InMemoryUserFollowsStore,
  type UserFollowsStore,
} from "./modules/follows/user-follows.js";
import { buildAskEvidence, buildCatchUpSummary } from "./modules/matches/insights.js";
import { deriveInningsScore } from "./modules/matches/scoring.js";
import {
  pushSubscriptionSchema,
  WicketPushService,
} from "./modules/notifications/push-service.js";
import type { RealtimeEventBus } from "./modules/realtime/event-bus.js";
import { InMemoryRepository, DuplicateError, NotFoundError } from "./repositories/memory.js";
import type { KrikbuzzRepository } from "./repositories/types.js";
import type { AppLogger } from "./utils/logger.js";
import type { MatchWebSocketHub } from "./websocket/hub.js";

export interface AppDependencies {
  repo?: KrikbuzzRepository;
  ai?: AiProvider;
  aiQuota?: AiQuotaManager;
  aiQuotaStore?: RedisAiQuotaStore;
  hub?: MatchWebSocketHub;
  eventBus?: RealtimeEventBus;
  cricketData?: CricketDataService;
  pushService?: WicketPushService;
  followsStore?: UserFollowsStore;
  onSimulate?: (matchId: string, count: number) => Promise<number[]>;
}

export function createApp(env: Env, logger: AppLogger, deps: AppDependencies = {}): Express {
  const app = express();
  const repo = deps.repo ?? new InMemoryRepository();
  const followsStore = deps.followsStore ?? new InMemoryUserFollowsStore();
  const pushService =
    deps.pushService ??
    new WicketPushService(logger, {
      vapidPublicKey: process.env.VAPID_PUBLIC_KEY,
      vapidPrivateKey: process.env.VAPID_PRIVATE_KEY,
    });
  const ai = deps.ai ?? new UnavailableAiProvider(env.ALLOW_DEV_MODERATION_FALLBACK);
  const chatLimiter = new ChatRateLimiter(5, 10_000);
  const reactionLimiter = new ChatRateLimiter(20, 10_000);
  const reactionPayloadSchema = z.object({
    reaction: z.enum(["love", "fire", "clap", "wow", "laugh", "perfect"]),
  });
  const requireAuth = createRequireAuth(() => env.JWT_SECRET);

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
      credentials: true,
    }),
  );
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 120,
      standardHeaders: "draft-8",
      legacyHeaders: false,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(pinoHttp({ logger }));

  // 1. Health (exact Round 2 contract preserved)
  app.get("/api/health", (_req, res) => {
    const payload = healthResponseSchema.parse({ status: "ok" });
    res.json(payload);
  });

  // 1b. Operational readiness & Redis Pub/Sub status (separate from /api/health)
  app.get("/api/ready", (_req, res) => {
    const realtime = deps.eventBus
      ? deps.eventBus.getStatus()
      : {
        mode: "local" as const,
        redisConfigured: false,
        connected: true,
        publisherStatus: "not_configured" as const,
        subscriberStatus: "not_configured" as const,
        lastConnectedAt: null,
        instanceId: "standalone",
      };
    const isReady = realtime.connected || !env.REDIS_REQUIRED;
    res.status(isReady ? 200 : 503).json({
      ready: isReady,
      realtime,
    });
  });

  // 2. Auth
  app.post("/api/auth/signup", async (req, res) => {
    const parsed = signupRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid signup payload." },
      });
      return;
    }
    if (!env.JWT_SECRET) {
      res.status(503).json({
        error: { code: "AUTH_UNAVAILABLE", message: "JWT_SECRET is not configured." },
      });
      return;
    }
    try {
      const passwordHash = await bcrypt.hash(parsed.data.password, 10);
      // Public signup strictly assigns role "fan" server-side.
      const user = await repo.createUser({
        email: parsed.data.email,
        passwordHash,
        name: parsed.data.name,
        role: "fan",
      });
      const token = await signAccessToken(
        { sub: user.id, email: user.email, name: user.name, role: user.role },
        env.JWT_SECRET,
      );
      res.status(201).json({
        token,
        user: { id: user.id, email: user.email, name: user.name, role: user.role },
      });
    } catch (err) {
      if (err instanceof DuplicateError) {
        res.status(409).json({
          error: { code: "EMAIL_EXISTS", message: "Email is already registered." },
        });
        return;
      }
      throw err;
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    const parsed = loginRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid login payload." },
      });
      return;
    }
    if (!env.JWT_SECRET) {
      res.status(503).json({
        error: { code: "AUTH_UNAVAILABLE", message: "JWT_SECRET is not configured." },
      });
      return;
    }
    const user = await repo.findUserByEmail(parsed.data.email);
    if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
      res.status(401).json({
        error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password." },
      });
      return;
    }
    const token = await signAccessToken(
      { sub: user.id, email: user.email, name: user.name, role: user.role },
      env.JWT_SECRET,
    );
    res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  });

  // 3. Matches & balls
  app.get("/api/matches", async (req, res) => {
    const statusFilter = typeof req.query.status === "string" ? req.query.status.trim() : "";
    const formatFilter =
      typeof req.query.format === "string" ? req.query.format.trim().toLowerCase() : "";
    const compFilter =
      typeof req.query.competition === "string" ? req.query.competition.trim().toLowerCase() : "";
    const sourceFilter = typeof req.query.source === "string" ? req.query.source.trim() : "";
    const searchFilter =
      typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";

    let matchList = await repo.listMatches();
    if (statusFilter) matchList = matchList.filter((m) => m.status === statusFilter);
    if (formatFilter) matchList = matchList.filter((m) => m.format.toLowerCase() === formatFilter);
    if (compFilter) {
      matchList = matchList.filter((m) => m.series.toLowerCase().includes(compFilter));
    }
    if (sourceFilter) {
      matchList = matchList.filter((m) => (m.source ?? "simulated") === sourceFilter);
    }
    if (searchFilter) {
      matchList = matchList.filter(
        (m) =>
          m.teamAName.toLowerCase().includes(searchFilter) ||
          m.teamBName.toLowerCase().includes(searchFilter) ||
          m.teamACode.toLowerCase().includes(searchFilter) ||
          m.teamBCode.toLowerCase().includes(searchFilter) ||
          m.series.toLowerCase().includes(searchFilter) ||
          m.venue.toLowerCase().includes(searchFilter),
      );
    }

    const limitRaw = typeof req.query.limit === "string" ? Number(req.query.limit) : 100;
    const pageRaw = typeof req.query.page === "string" ? Number(req.query.page) : 0;
    const offsetRaw = typeof req.query.offset === "string" ? Number(req.query.offset) : 0;
    const limit = Number.isInteger(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : 100;
    const offset =
      Number.isInteger(pageRaw) && pageRaw > 0
        ? (pageRaw - 1) * limit
        : Number.isInteger(offsetRaw) && offsetRaw >= 0
          ? offsetRaw
          : 0;
    const sliced = matchList.slice(offset, offset + limit);

    const enriched = await Promise.all(
      sliced.map(async (m) => {
        const balls = await repo.getBallsSince(m.id, 0);
        const innScore = deriveInningsScore(balls, m.currentInnings, m.cycleNumber ?? 1);
        const isSimulated = (m.source ?? "simulated") === "simulated";
        const providerScores = m.scores ?? [];
        return {
          ...m,
          source: m.source ?? "simulated",
          scores: providerScores,
          score: innScore,
          capabilities: {
            hasScore: isSimulated || balls.length > 0 || providerScores.length > 0,
            hasScorecard: isSimulated || m.status !== "upcoming",
            hasBallByBall: isSimulated || Boolean(m.bbbEnabled),
            hasSquad: Boolean(m.hasSquad),
            hasCommentary: isSimulated || Boolean(m.bbbEnabled),
            dataFreshness: m.lastSyncedAt ? "fresh" : "unknown",
          },
        };
      }),
    );
    const cricketStatus = deps.cricketData?.getStatus();
    res.json({
      matches: enriched,
      total: matchList.length,
      limit,
      offset,
      page: Math.floor(offset / limit) + 1,
      lastSyncedAt: cricketStatus?.lastSync.lastSuccessfulSyncAt ?? null,
      syncComplete: cricketStatus?.lastSync.syncComplete ?? false,
      providerStatus: cricketStatus
        ? {
            provider: cricketStatus.provider,
            enabled: cricketStatus.enabled,
            configured: cricketStatus.configured,
            pollingEnabled: cricketStatus.pollingEnabled,
            lastSuccessfulSyncAt: cricketStatus.lastSync.lastSuccessfulSyncAt,
            lastError: cricketStatus.quota.lastError,
            quotaExhausted: cricketStatus.quota.quotaExhausted,
            providerHitsToday: cricketStatus.quota.providerHitsToday,
            providerHitsLimit: cricketStatus.quota.providerHitsLimit,
          }
        : null,
    });
  });

  app.get("/api/matches/:id", async (req, res) => {
    const matchId = String(req.params.id);
    const match = await repo.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
      return;
    }
    const balls = await repo.getBallsSince(match.id, 0);
    const innScore = deriveInningsScore(balls, match.currentInnings, match.cycleNumber ?? 1);
    const isSimulated = (match.source ?? "simulated") === "simulated";
    const providerScores = match.scores ?? [];
    res.json({
      match: {
        ...match,
        source: match.source ?? "simulated",
        scores: providerScores,
        score: innScore,
        capabilities: {
          hasScore: isSimulated || balls.length > 0 || providerScores.length > 0,
          hasScorecard: isSimulated || match.status !== "upcoming",
          hasBallByBall: isSimulated || Boolean(match.bbbEnabled),
          hasSquad: Boolean(match.hasSquad),
          hasCommentary: isSimulated || Boolean(match.bbbEnabled),
          dataFreshness: match.lastSyncedAt ? "fresh" : "unknown",
        },
      },
    });
  });

  // 3b. External cricket data status, coverage, and admin-only manual sync
  app.get("/api/cricket-data/status", (_req, res) => {
    if (!deps.cricketData) {
      res.json({
        enabled: false,
        configured: false,
        pollingEnabled: false,
        provider: env.CRICKET_API_PROVIDER,
      });
      return;
    }
    res.json(deps.cricketData.getStatus());
  });

  app.get("/api/cricket-data/coverage", async (_req, res) => {
    if (!deps.cricketData) {
      res.json({
        provider: env.CRICKET_API_PROVIDER,
        totalProviderMatches: 0,
        competitions: [],
        limitations: ["External cricket data provider is not initialized."],
      });
      return;
    }
    const report = await deps.cricketData.getCoverageReport();
    res.json(report);
  });

  // 3c. Admin-only AI diagnostics & quota budget status (no secrets, no private content)
  app.get("/api/admin/ai/status", requireAuth, requireRole("admin"), async (_req, res) => {
    if (deps.aiQuotaStore) {
      try {
        const snapshot = await deps.aiQuotaStore.getSnapshot();
        res.json({
          configured: ai.isConfigured(),
          model: ai.getModel?.() ?? env.GEMINI_MODEL,
          quotaMode: "redis",
          quota: snapshot,
        });
        return;
      } catch {
        res.status(503).json({
          error: {
            code: "QUOTA_STORE_UNAVAILABLE",
            message: "Shared Redis AI quota state is temporarily unavailable.",
          },
        });
        return;
      }
    }
    res.json({
      configured: ai.isConfigured(),
      model: ai.getModel?.() ?? env.GEMINI_MODEL,
      quotaMode: "local",
      quota: deps.aiQuota ? deps.aiQuota.getStatus() : null,
    });
  });

  app.post(
    "/api/admin/cricket-data/sync",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      if (!deps.cricketData) {
        res.status(503).json({
          error: {
            code: "PROVIDER_UNAVAILABLE",
            message: "External cricket data provider is not initialized.",
          },
        });
        return;
      }
      const mode =
        req.body && typeof (req.body as { mode?: unknown }).mode === "string"
          ? (req.body as { mode: string }).mode
          : "live";

      try {
        const results: Record<string, unknown> = {};
        if (mode === "live" || mode === "all") {
          results.live = await deps.cricketData.syncCurrentMatches(true);
        }
        if (mode === "upcoming" || mode === "all") {
          results.upcoming = await deps.cricketData.syncUpcomingMatches(true);
        }
        res.status(200).json({ mode, results, status: deps.cricketData.getStatus() });
      } catch (err) {
        logger.warn({ err: err instanceof Error ? err.message : String(err) }, "Manual sync failed");
        res.status(502).json({
          error: {
            code: "SYNC_FAILED",
            message: err instanceof Error ? err.message : "External sync failed.",
          },
        });
      }
    },
  );

  app.get("/api/matches/:id/balls", async (req, res) => {
    const matchId = req.params.id;
    const match = await repo.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
      return;
    }
    const parsedQuery = sinceQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      res.status(400).json({
        error: { code: "INVALID_QUERY", message: "since must be a non-negative integer." },
      });
      return;
    }
    const balls = await repo.getBallsSince(matchId, parsedQuery.data.since);
    res.json({ balls });
  });

  // 3b. Smart Catch-up summary (deterministic from persisted deliveries).
  app.get("/api/matches/:id/catch-up", async (req, res) => {
    const matchId = req.params.id;
    const match = await repo.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
      return;
    }
    const parsedQuery = sinceQuerySchema.safeParse(req.query);
    const since = parsedQuery.success ? parsedQuery.data.since : 0;
    const balls = await repo.getBallsSince(matchId, 0);
    res.json(buildCatchUpSummary(matchId, balls, since, match.cycleNumber ?? 1));
  });

  // 4. Predictions
  app.get("/api/matches/:id/predictions/me", requireAuth, async (req: AuthenticatedRequest, res) => {
    const matchId = String(req.params.id);
    const match = await repo.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
      return;
    }
    const activeCycle = match.cycleNumber ?? 1;
    const predictions = await repo.getUserPredictions(matchId, req.user!.sub, activeCycle);
    res.json({ predictions, cycleNumber: activeCycle });
  });

  app.post("/api/matches/:id/predictions", requireAuth, async (req: AuthenticatedRequest, res) => {
    const matchId = String(req.params.id);
    const match = await repo.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
      return;
    }
    const parsed = createPredictionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid prediction payload." },
      });
      return;
    }
    const activeCycle = match.cycleNumber ?? 1;
    const balls = await repo.getBallsSince(matchId, 0);
    const currentOverStarted = balls.some(
      (b) =>
        (b.cycleNumber ?? 1) === activeCycle &&
        b.inningsNumber === parsed.data.innings &&
        b.overNumber >= parsed.data.over,
    );
    if (currentOverStarted) {
      res.status(409).json({
        error: {
          code: "PREDICTION_LOCKED",
          message: "Predictions are locked once the target over has started.",
        },
      });
      return;
    }
    try {
      const prediction = await repo.createPrediction({
        matchId,
        userId: req.user!.sub,
        cycleNumber: activeCycle,
        inningsNumber: parsed.data.innings,
        overNumber: parsed.data.over,
        bucket: parsed.data.bucket,
      });
      res.status(201).json({ prediction });
    } catch (err) {
      if (err instanceof DuplicateError) {
        res.status(409).json({
          error: {
            code: "DUPLICATE_PREDICTION",
            message: "You have already submitted a prediction for this over.",
          },
        });
        return;
      }
      if (err instanceof NotFoundError) {
        res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
        return;
      }
      throw err;
    }
  });

  // 5. Leaderboard
  app.get("/api/matches/:id/leaderboard", async (req, res) => {
    const matchId = req.params.id;
    const match = await repo.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
      return;
    }
    const leaderboard = await repo.getLeaderboard(matchId);
    res.json({ leaderboard });
  });

  // 6. Fan chat (history + rate limit 5 / 10s + AI moderation HTTP 422)
  app.get("/api/matches/:id/chat", async (req, res) => {
    const matchId = String(req.params.id);
    const match = await repo.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
      return;
    }
    const messages = await repo.listChatMessages(matchId, 50);
    res.json({ messages });
  });

  app.post("/api/matches/:id/chat", requireAuth, async (req: AuthenticatedRequest, res) => {
    const matchId = String(req.params.id);
    const match = await repo.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
      return;
    }
    const parsed = createChatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Message must be between 1 and 500 chars." },
      });
      return;
    }
    const userId = req.user!.sub;
    const currentUser = await repo.findUserById(userId);
    if (!currentUser) {
      logger.warn({ matchId, userId }, "Rejected chat from stale JWT referencing missing user");
      res.status(401).json({
        error: {
          code: "AUTH_SESSION_INVALID",
          message: "Your session is no longer valid. Please sign in again.",
        },
      });
      return;
    }

    if (!chatLimiter.allow(userId)) {
      res.status(429).json({
        error: {
          code: "RATE_LIMITED",
          message: "Maximum 5 messages per 10 seconds allowed.",
        },
      });
      return;
    }

    let moderation;
    try {
      if (deps.aiQuotaStore) {
        const reservation = await deps.aiQuotaStore.tryReserve("moderation");
        if (!reservation.allowed) {
          res.status(503).json({
            error: {
              code:
                reservation.reason === "redis_unavailable"
                  ? "QUOTA_STORE_UNAVAILABLE"
                  : "MODERATION_RATE_LIMITED",
              message:
                reservation.reason === "redis_unavailable"
                  ? "Shared AI quota service is unavailable. Messages cannot be sent safely right now."
                  : "AI moderation quota is currently paused by shared circuit breaker. Messages cannot be sent safely right now.",
            },
          });
          return;
        }
      } else if (deps.aiQuota) {
        const allowance = deps.aiQuota.canRequest("moderation");
        if (!allowance.allowed) {
          res.status(503).json({
            error: {
              code: "MODERATION_RATE_LIMITED",
              message:
                "AI moderation quota is currently paused by circuit breaker. Messages cannot be sent safely right now.",
            },
          });
          return;
        }
        deps.aiQuota.recordAttempt("moderation");
      }
      moderation = await ai.moderateMessage(parsed.data.text);
      deps.aiQuota?.recordSuccess();
    } catch (err) {
      if (!ai.isConfigured()) {
        logger.warn({ matchId, code: "MODERATION_NOT_CONFIGURED" }, "AI moderation not configured");
        res.status(503).json({
          error: {
            code: "MODERATION_NOT_CONFIGURED",
            message:
              "Chat moderation is not configured on this server. Messages cannot be sent safely right now.",
          },
        });
        return;
      }

      const classified = classifyGeminiError(err);
      if (deps.aiQuotaStore) {
        await deps.aiQuotaStore.recordFailure(
          classified,
          err instanceof Error ? err.message : String(err),
        );
      } else {
        deps.aiQuota?.recordFailure(classified, err instanceof Error ? err.message : String(err));
      }
      const codeMap: Record<string, { code: string; message: string }> = {
        rate_limited: {
          code: "MODERATION_RATE_LIMITED",
          message:
            "AI moderation quota is currently exceeded. Messages cannot be sent safely until quota resets.",
        },
        auth_error: {
          code: "MODERATION_AUTH_ERROR",
          message: "AI moderation authentication failed on the server.",
        },
        model_not_found: {
          code: "MODERATION_MODEL_UNAVAILABLE",
          message: "Configured AI moderation model is currently unavailable.",
        },
        timeout: {
          code: "MODERATION_TIMEOUT",
          message: "AI moderation timed out. Please retry your message in a moment.",
        },
        upstream_unavailable: {
          code: "MODERATION_UPSTREAM_UNAVAILABLE",
          message: "AI moderation service is temporarily unavailable. Please retry shortly.",
        },
        invalid_request: {
          code: "MODERATION_INVALID_REQUEST",
          message: "AI moderation rejected the request configuration.",
        },
        empty_response: {
          code: "MODERATION_INVALID_RESPONSE",
          message: "AI moderation returned an invalid response. Please retry shortly.",
        },
      };
      const mapped = codeMap[classified.category] ?? {
        code: "MODERATION_UNAVAILABLE",
        message: "Chat moderation service is temporarily unavailable. Messages cannot be sent safely right now.",
      };

      logger.warn(
        {
          matchId,
          model: ai.getModel?.() ?? "unknown",
          category: classified.category,
          status: classified.status,
          retryable: classified.retryable,
          code: mapped.code,
        },
        "AI moderation unavailable",
      );
      res.status(503).json({ error: mapped });
      return;
    }

    if (!moderation.allowed) {
      res.status(422).json({
        error: {
          code: "MODERATION_REJECTED",
          message: moderation.reason ?? "Message rejected by moderation.",
        },
      });
      return;
    }

    const message = await repo.createChatMessage({
      matchId,
      userId,
      text: parsed.data.text,
    });
    deps.hub?.broadcastChat(message);
    res.status(201).json({ message });
  });

  // 6b. Ephemeral Fan Zone Quick Reactions (separate from chat_messages & 5/10s message limit)
  app.post("/api/matches/:id/reactions", requireAuth, async (req: AuthenticatedRequest, res) => {
    const matchId = String(req.params.id);
    const match = await repo.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
      return;
    }
    const parsed = reactionPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid reaction type." },
      });
      return;
    }
    const userId = req.user!.sub;
    const currentUser = await repo.findUserById(userId);
    if (!currentUser) {
      res.status(401).json({
        error: {
          code: "AUTH_SESSION_INVALID",
          message: "Your session is no longer valid. Please sign in again.",
        },
      });
      return;
    }
    if (!reactionLimiter.allow(userId)) {
      res.status(429).json({
        error: {
          code: "REACTION_RATE_LIMITED",
          message: "Too many reactions sent. Please slow down briefly.",
        },
      });
      return;
    }

    const event = {
      type: "chat.reaction" as const,
      id: randomUUID(),
      matchId,
      reaction: parsed.data.reaction,
      userName: currentUser.name,
      timestamp: new Date().toISOString(),
    };
    deps.hub?.broadcastJson(matchId, event);
    res.status(202).json({ event });
  });

  // 7. Ask the Match (source-aware grounding: simulator BBB + provider scores_json/scorecard)
  app.post("/api/matches/:id/ask", async (req, res) => {
    const matchId = req.params.id;
    const match = await repo.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
      return;
    }
    const parsed = askMatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid question payload." },
      });
      return;
    }
    const balls = await repo.getBallsSince(matchId, 0);
    const activeCycle = match.cycleNumber ?? 1;
    const cachedScorecard =
      (match.source ?? "simulated") === "provider_live" && match.externalMatchId
        ? deps.cricketData?.getCachedScorecard(match.externalMatchId) ?? null
        : null;
    const matchContext = {
      matchId: match.id,
      source: match.source ?? "simulated",
      teamAName: match.teamAName,
      teamBName: match.teamBName,
      series: match.series,
      venue: match.venue,
      format: match.format,
      status: match.status,
      statusText: match.statusText ?? null,
      tossSummary: match.tossSummary ?? null,
      target: match.target,
      cycleNumber: activeCycle,
      currentInnings: match.currentInnings,
      scores: match.scores ?? [],
      scorecard: cachedScorecard,
      lastSyncedAt: match.lastSyncedAt ? match.lastSyncedAt.toISOString() : null,
    };

    // Reserve Ask Match quota via shared Redis store (or local manager) before invoking Gemini.
    let canCallGemini = ai.isConfigured();
    if (canCallGemini && deps.aiQuotaStore) {
      const reservation = await deps.aiQuotaStore.tryReserve("ask_match");
      canCallGemini = reservation.allowed;
    } else if (canCallGemini && deps.aiQuota) {
      const allowance = deps.aiQuota.canRequest("ask_match");
      canCallGemini = allowance.allowed;
      if (canCallGemini) deps.aiQuota.recordAttempt("ask_match");
    }

    const evidence = buildAskEvidence(parsed.data.question, balls, {
      id: match.id,
      source: matchContext.source,
      currentInnings: match.currentInnings,
      cycleNumber: activeCycle,
      target: match.target,
      tossSummary: matchContext.tossSummary,
      venue: match.venue,
      scores: matchContext.scores,
    });

    if (!canCallGemini && ai.isConfigured()) {
      const { context, refusalMessage } = buildGroundedMatchContext(
        parsed.data.question,
        balls,
        match.currentInnings,
        { target: match.target, cycleNumber: activeCycle, matchContext },
      );
      res.json({
        answer: context ? context.deterministicAnswer : refusalMessage ?? INSUFFICIENT_DATA_MESSAGE,
        source: context ? "deterministic_fallback" : "refusal",
        grounded: Boolean(context),
        contextVersion: context?.contextVersion ?? (matchContext.source === "provider_live" ? "provider_aggregate_v1" : "simulator_bbb_v1"),
        answeredAt: new Date().toISOString(),
        evidence: context ? evidence : [],
      });
      return;
    }

    const detailed = ai.answerMatchQuestionDetailed
      ? await ai.answerMatchQuestionDetailed(parsed.data.question, balls, match.currentInnings, {
        target: match.target,
        cycleNumber: activeCycle,
        matchContext,
      })
      : {
        answer: await ai.answerMatchQuestion(parsed.data.question, balls, match.currentInnings, {
          target: match.target,
          cycleNumber: activeCycle,
          matchContext,
        }),
        source: "deterministic_fallback" as const,
        grounded: true,
        contextVersion:
          matchContext.source === "provider_live" ? "provider_aggregate_v1" : "simulator_bbb_v1",
        answeredAt: new Date().toISOString(),
      };

    logger.info(
      {
        matchId,
        source: matchContext.source,
        answerSource: detailed.source,
        grounded: detailed.grounded,
        cycleNumber: activeCycle,
      },
      "Ask Match answered",
    );
    res.json({
      ...detailed,
      evidence: detailed.grounded ? evidence : [],
    });
  });

  // 7a. On-demand cached provider scorecard endpoint
  app.get("/api/matches/:id/scorecard", async (req, res) => {
    const matchId = String(req.params.id);
    const match = await repo.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
      return;
    }
    if ((match.source ?? "simulated") !== "provider_live" || !match.externalMatchId) {
      res.json({
        source: match.source ?? "simulated",
        scorecard: null,
        capabilities: {
          hasScorecard: false,
          hasBattingStats: false,
          hasBowlingStats: false,
        },
        message: "Use /api/matches/:id/balls for simulator scorecard computation.",
      });
      return;
    }
    if (!deps.cricketData) {
      res.status(503).json({
        error: {
          code: "PROVIDER_UNAVAILABLE",
          message: "External cricket data provider is not initialized.",
        },
      });
      return;
    }
    try {
      const result = await deps.cricketData.getMatchScorecard(match.externalMatchId);
      res.json({
        source: "provider_live",
        scorecard: result.data,
        meta: result.meta,
        capabilities: {
          hasScorecard: Boolean(result.data && result.data.innings.length > 0),
          hasBattingStats: Boolean(result.data?.hasBattingStats),
          hasBowlingStats: Boolean(result.data?.hasBowlingStats),
        },
      });
    } catch (err) {
      logger.warn(
        { matchId, err: err instanceof Error ? err.message : String(err) },
        "Provider scorecard fetch unavailable",
      );
      res.status(502).json({
        error: {
          code: "SCORECARD_UNAVAILABLE",
          message: "Detailed scorecard is temporarily unavailable for this match.",
        },
      });
    }
  });

  // 7b. G2 AI Innings Summaries
  app.get("/api/matches/:id/summaries", async (req, res) => {
    const matchId = String(req.params.id);
    const match = await repo.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
      return;
    }
    const rawCycle = typeof req.query.cycle === "string" ? Number(req.query.cycle) : undefined;
    const cycleFilter =
      rawCycle !== undefined && Number.isInteger(rawCycle) && rawCycle > 0 ? rawCycle : undefined;
    const summaries = await repo.getInningsSummaries(matchId, cycleFilter);
    res.json({ summaries });
  });

  // 8. Admin simulate (strict server-side role enforcement)
  app.post(
    "/api/matches/:id/simulate",
    requireAuth,
    requireRole("admin"),
    async (req, res) => {
      const matchId = String(req.params.id);
      const match = await repo.getMatchById(matchId);
      if (!match) {
        res.status(404).json({ error: { code: "MATCH_NOT_FOUND", message: "Match not found." } });
        return;
      }
      const parsed = simulateRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: { code: "VALIDATION_ERROR", message: "Invalid simulation payload." },
        });
        return;
      }
      const count = parsed.data?.count ?? 1;
      if (deps.onSimulate) {
        const seqs = await deps.onSimulate(matchId, count);
        res.status(202).json({ matchId, generatedSeqs: seqs });
        return;
      }
      const { ball } = await repo.appendDelivery(matchId, {
        inningsNumber: match.currentInnings === 2 ? 2 : 1,
        batterName: "R. Menon",
        bowlerName: "T. Iqbal",
        runsBatter: 1,
        runsExtras: 0,
        extraType: "none",
        isWicket: false,
      });
      deps.hub?.broadcastBall(ball);
      res.status(202).json({ matchId, generatedSeqs: [ball.seq] });
    },
  );

  // Optional Web Push subscription endpoints (never expose VAPID private keys).
  app.get("/api/push/status", requireAuth, async (req: AuthenticatedRequest, res) => {
    const matchId = typeof req.query.matchId === "string" ? req.query.matchId : undefined;
    res.json(await pushService.getPublicStatus(req.user?.sub, matchId));
  });

  app.post("/api/push/subscribe", requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = pushSubscriptionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid Web Push subscription payload." },
      });
      return;
    }
    const stored = await pushService.subscribe(req.user!.sub, parsed.data);
    res.status(201).json({
      subscription: { matchId: stored.matchId, createdAt: stored.createdAt },
      configured: pushService.isConfigured(),
    });
  });

  app.delete("/api/push/unsubscribe", requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = z
      .object({
        endpoint: z.string().url().max(2048).optional(),
        matchId: z.string().min(1).max(128).optional(),
      })
      .safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid unsubscribe payload." },
      });
      return;
    }
    const removed = await pushService.unsubscribe(
      req.user!.sub,
      parsed.data.endpoint,
      parsed.data.matchId,
    );
    res.json({ removed });
  });

  // Persistent user follow preferences (teams, players, competitions, matches).
  app.get("/api/me/follows", requireAuth, async (req: AuthenticatedRequest, res) => {
    const follows = await followsStore.list(req.user!.sub);
    res.json({ follows });
  });

  app.post("/api/me/follows", requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = followItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid follow payload." },
      });
      return;
    }
    const follow = await followsStore.add(req.user!.sub, parsed.data);
    res.status(201).json({ follow });
  });

  app.delete("/api/me/follows", requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = z
      .object({ kind: followKindSchema, entityId: z.string().min(1).max(160) })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid unfollow payload." },
      });
      return;
    }
    const removed = await followsStore.remove(req.user!.sub, parsed.data.kind, parsed.data.entityId);
    res.json({ removed });
  });

  app.put("/api/me/follows/sync", requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = z
      .object({ items: z.array(followItemSchema).max(100) })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: "VALIDATION_ERROR", message: "Invalid follow sync payload." },
      });
      return;
    }
    const follows = await followsStore.sync(req.user!.sub, parsed.data.items);
    res.json({ follows });
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
