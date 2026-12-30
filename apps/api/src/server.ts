import dns from "node:dns";
import { createServer } from "node:http";

// Prefer IPv4 DNS results so CricketData API calls avoid dual-stack/NAT64 timeouts.
dns.setDefaultResultOrder("ipv4first");
import { Redis } from "ioredis";
import { createDatabaseClient } from "@krikbuzz/database";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { GeminiAiProvider, UnavailableAiProvider } from "./modules/ai/provider.js";
import { AiQuotaManager } from "./modules/ai/quota-manager.js";
import { RedisAiQuotaStore } from "./modules/ai/redis-quota-store.js";
import { CricketDataScheduler } from "./modules/cricket-data/jobs/cricket-data-scheduler.js";
import { CricketDataOrgProvider } from "./modules/cricket-data/providers/cricketapi.provider.js";
import { CricketDataCacheService } from "./modules/cricket-data/services/cricket-data-cache.service.js";
import { CricketDataQuotaService } from "./modules/cricket-data/services/cricket-data-quota.service.js";
import { CricketDataSyncService } from "./modules/cricket-data/services/cricket-data-sync.service.js";
import { CricketDataService } from "./modules/cricket-data/services/cricket-data.service.js";
import { RedisCricketQuotaStore } from "./modules/cricket-data/services/redis-cricket-quota.store.js";
import { PostgresUserFollowsStore, type UserFollowsStore } from "./modules/follows/user-follows.js";
import {
  PostgresPushSubscriptionStore,
  WicketPushService,
  type PushSubscriptionStore,
} from "./modules/notifications/push-service.js";
import { LocalEventBus, type RealtimeEventBus } from "./modules/realtime/event-bus.js";
import { RedisEventBus } from "./modules/realtime/redis-bus.js";
import { DemoMatchSimulator } from "./modules/simulator/engine.js";
import { InMemoryRepository } from "./repositories/memory.js";
import { DrizzleRepository } from "./repositories/postgres.js";
import type { KrikbuzzRepository } from "./repositories/types.js";
import { createLogger } from "./utils/logger.js";
import { MatchWebSocketHub } from "./websocket/hub.js";

const env = loadEnv();
const logger = createLogger(env.NODE_ENV);

async function bootstrap(): Promise<void> {
  let repo: KrikbuzzRepository;
  let followsStore: UserFollowsStore | undefined;
  let pushStore: PushSubscriptionStore | undefined;

  if (env.DATABASE_URL) {
    const client = createDatabaseClient(env.DATABASE_URL);
    repo = new DrizzleRepository(client);
    followsStore = new PostgresUserFollowsStore(client.pool);
    pushStore = new PostgresPushSubscriptionStore(client.pool);
    // Fail fast if PostgreSQL is unreachable — NEVER silently fall back to memory.
    await repo.ensureDemoMatch();
    logger.info("Connected to PostgreSQL via DrizzleRepository");
  } else if (env.NODE_ENV !== "production" && env.USE_IN_MEMORY_REPO) {
    repo = new InMemoryRepository();
    await repo.ensureDemoMatch();
    logger.warn(
      "Running with explicit USE_IN_MEMORY_REPO=true (non-persistent development mode).",
    );
  } else {
    logger.fatal(
      "DATABASE_URL is required. Set DATABASE_URL for PostgreSQL persistence (or USE_IN_MEMORY_REPO=true in non-production).",
    );
    process.exit(1);
  }

  const ai = env.GEMINI_API_KEY
    ? new GeminiAiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL)
    : new UnavailableAiProvider(env.ALLOW_DEV_MODERATION_FALLBACK);
  const aiQuotaConfig = {
    model: env.GEMINI_MODEL,
    dailyLimit: env.GEMINI_DAILY_LIMIT,
    interactiveReserve: env.GEMINI_INTERACTIVE_RESERVE,
    commentaryEnabled: env.GEMINI_COMMENTARY_ENABLED,
  };
  const aiQuota = new AiQuotaManager(aiQuotaConfig);
  const aiQuotaRedis = env.REDIS_URL ? new Redis(env.REDIS_URL) : null;
  const aiQuotaStore = aiQuotaRedis
    ? new RedisAiQuotaStore(aiQuotaRedis, aiQuotaConfig, env.APP_ENV ?? env.NODE_ENV)
    : undefined;

  if (!env.GEMINI_API_KEY) {
    logger.warn(
      { allowDevModerationFallback: env.ALLOW_DEV_MODERATION_FALLBACK },
      "GEMINI_API_KEY is not set — Gemini AI disabled.",
    );
  }

  // Enforce explicit production Redis requirement when configured.
  const redisRequired = env.REDIS_REQUIRED || env.NODE_ENV === "production";
  if (redisRequired && !env.REDIS_URL) {
    logger.fatal(
      "REDIS_URL is required in production (or when REDIS_REQUIRED=true). Refusing to start in single-instance local-only mode.",
    );
    process.exit(1);
  }

  const eventBus: RealtimeEventBus = env.REDIS_URL
    ? new RedisEventBus({
        redisUrl: env.REDIS_URL,
        appEnv: env.APP_ENV ?? env.NODE_ENV,
        logger,
      })
    : new LocalEventBus();

  try {
    await eventBus.start();
    logger.info(
      { mode: eventBus.mode, instanceId: eventBus.instanceId },
      "Realtime event bus ready",
    );
  } catch (err) {
    logger.fatal(
      { err: err instanceof Error ? err.message : String(err), mode: eventBus.mode },
      "Failed to start realtime event bus",
    );
    process.exit(1);
  }

  const refs: {
    hub?: MatchWebSocketHub;
    simulator?: DemoMatchSimulator;
    cricketScheduler?: CricketDataScheduler;
  } = {};

  const cricketProvider = new CricketDataOrgProvider({
    baseUrl: env.CRICKET_API_BASE_URL,
    apiKey: env.CRICKET_API_KEY,
  });
  const cricketCache = new CricketDataCacheService();
  const cricketQuota = new CricketDataQuotaService(
    env.CRICKET_API_PROVIDER,
    env.CRICKET_API_DAILY_HARD_LIMIT,
    env.CRICKET_API_RESERVE_HITS,
  );
  const cricketSync = new CricketDataSyncService(repo, undefined, logger);
  const cricketSharedQuota = aiQuotaRedis
    ? new RedisCricketQuotaStore(
        aiQuotaRedis,
        env.CRICKET_API_PROVIDER,
        env.CRICKET_API_DAILY_HARD_LIMIT,
        env.CRICKET_API_RESERVE_HITS,
        env.APP_ENV ?? env.NODE_ENV,
      )
    : undefined;
  const cricketData = new CricketDataService(
    cricketProvider,
    cricketCache,
    cricketQuota,
    cricketSync,
    repo,
    logger,
    {
      enabled: env.CRICKET_API_ENABLED,
      pollingEnabled: env.CRICKET_API_POLLING_ENABLED,
      liveRefreshMs: env.CRICKET_API_LIVE_REFRESH_MS,
      upcomingRefreshMs: env.CRICKET_API_UPCOMING_REFRESH_MS,
      recentRefreshMs: env.CRICKET_API_RECENT_REFRESH_MS,
      sharedQuota: cricketSharedQuota,
    },
  );

  const pushService = new WicketPushService(logger, {
    vapidPublicKey: env.VAPID_PUBLIC_KEY,
    vapidPrivateKey: env.VAPID_PRIVATE_KEY,
    vapidSubject: env.VAPID_SUBJECT,
    store: pushStore,
  });

  const app = createApp(env, logger, {
    repo,
    ai,
    aiQuota,
    aiQuotaStore,
    eventBus,
    cricketData,
    followsStore,
    pushService,
    get hub() {
      return refs.hub;
    },
    onSimulate: async (matchId, count) => {
      if (!refs.simulator) return [];
      const seqs: number[] = [];
      for (let i = 0; i < count; i += 1) {
        const ball = await refs.simulator.emitSingleDelivery(matchId);
        seqs.push(ball.seq);
      }
      return seqs;
    },
  });

  const server = createServer(app);
  refs.hub = new MatchWebSocketHub(server, repo, logger, eventBus);
  refs.simulator = new DemoMatchSimulator(repo, refs.hub, ai, logger, env.SIMULATOR_INTERVAL_MS, {
    quotaManager: aiQuota,
    quotaStore: aiQuotaStore,
    commentaryBatchSize: env.GEMINI_COMMENTARY_BATCH_SIZE,
    pushService,
  });
  refs.cricketScheduler = new CricketDataScheduler(cricketData, logger, {
    liveMs: env.CRICKET_API_LIVE_REFRESH_MS,
    upcomingMs: env.CRICKET_API_UPCOMING_REFRESH_MS,
  });

  if (env.SIMULATOR_ENABLED) {
    refs.simulator.start("demo");
  }
  refs.cricketScheduler.start();

  server.listen(env.API_PORT, () => {
    logger.info(
      {
        port: env.API_PORT,
        env: env.NODE_ENV,
        simulatorEnabled: env.SIMULATOR_ENABLED,
        cricketDataConfigured: cricketProvider.isConfigured(),
        cricketDataPolling: env.CRICKET_API_POLLING_ENABLED,
      },
      "@krikbuzz/api server listening",
    );
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, "Shutting down API server gracefully");
    refs.simulator?.stop();
    refs.cricketScheduler?.stop();
    void refs.hub
      ?.close()
      .then(() => eventBus.close())
      .then(() => aiQuotaRedis?.quit())
      .then(() => repo.close?.())
      .then(() => {
        server.close((err) => {
          if (err) {
            logger.error({ err }, "Error while closing HTTP server");
            process.exit(1);
          }
          process.exit(0);
        });
      });

    setTimeout(() => {
      logger.error("Forced shutdown after timeout");
      process.exit(1);
    }, 10_000).unref();
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

bootstrap().catch((err: unknown) => {
  logger.fatal({ err }, "Failed to start @krikbuzz/api server");
  process.exit(1);
});
