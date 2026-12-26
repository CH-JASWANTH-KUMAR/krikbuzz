import fs from "node:fs";
import path from "node:path";
import { createDatabaseClient, sql } from "@krikbuzz/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DuplicateError, NotFoundError } from "./repositories/memory.js";
import { DrizzleRepository } from "./repositories/postgres.js";

function readEnvDatabaseUrl(): string | undefined {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "../../.env"),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed.startsWith("DATABASE_URL=")) {
        return trimmed.slice("DATABASE_URL=".length).trim();
      }
    }
  }
  return undefined;
}

const TEST_DB_URL = process.env.TEST_DATABASE_URL;
const DEV_DB_URL = readEnvDatabaseUrl();

export function isSameDatabaseTarget(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  try {
    const ua = new URL(a);
    const ub = new URL(b);
    return ua.hostname === ub.hostname && ua.port === ub.port && ua.pathname === ub.pathname;
  } catch {
    return a === b;
  }
}

export function isIsolatedTestDatabaseName(url?: string): boolean {
  if (!url) return false;
  try {
    const dbName = new URL(url).pathname.replace(/^\/+/, "");
    return /(^|_)integration_test($|_)|(^|_)test($|_)/.test(dbName);
  } catch {
    return false;
  }
}

if (
  TEST_DB_URL &&
  process.env.ALLOW_DESTRUCTIVE_TEST_DB !== "true" &&
  (isSameDatabaseTarget(TEST_DB_URL, DEV_DB_URL) || !isIsolatedTestDatabaseName(TEST_DB_URL))
) {
  throw new Error(
    "Refusing to run destructive PostgreSQL integration tests: TEST_DATABASE_URL must point to a dedicated disposable test database distinct from DATABASE_URL (for example krikbuzz_integration_test).",
  );
}

const describeWithDb = TEST_DB_URL ? describe : describe.skip;

describeWithDb("DrizzleRepository PostgreSQL persistence", () => {
  let repo: DrizzleRepository;
  let dbClient: ReturnType<typeof createDatabaseClient>;

  beforeAll(async () => {
    dbClient = createDatabaseClient(TEST_DB_URL!);
    repo = new DrizzleRepository(dbClient);
    // Clean test tables for deterministic verification
    await dbClient.db.execute(
      sql`TRUNCATE TABLE chat_messages, predictions, balls, innings, simulator_locks, matches, users CASCADE`,
    );
    await repo.ensureDemoMatch();
  });

  afterAll(async () => {
    await repo.close();
  });

  it("persists users and enforces unique email constraint in PostgreSQL", async () => {
    const created = await repo.createUser({
      email: "pg-fan@example.com",
      passwordHash: "$2b$10$hashedpasswordplaceholder",
      name: "PG Fan",
      role: "fan",
    });
    expect(created.id).toBeTruthy();
    expect(created.role).toBe("fan");

    const loaded = await repo.findUserByEmail("PG-FAN@example.com");
    expect(loaded?.id).toBe(created.id);

    await expect(
      repo.createUser({
        email: "pg-fan@example.com",
        passwordHash: "$2b$10$otherhash",
        name: "Duplicate",
        role: "fan",
      }),
    ).rejects.toBeInstanceOf(DuplicateError);
  });

  it("persists deliveries with monotonic seq, survives restart, and enforces unique (match_id, seq)", async () => {
    const first = await repo.appendDelivery("demo", {
      inningsNumber: 1,
      batterName: "R. Menon",
      bowlerName: "T. Iqbal",
      runsBatter: 4,
      runsExtras: 0,
      extraType: "none",
      isWicket: false,
    });
    const second = await repo.appendDelivery("demo", {
      inningsNumber: 1,
      batterName: "R. Menon",
      bowlerName: "T. Iqbal",
      runsBatter: 0,
      runsExtras: 1,
      extraType: "wide",
      isWicket: false,
    });

    expect(first.ball.seq).toBe(1);
    expect(second.ball.seq).toBe(2);
    expect(second.ball.isLegalDelivery).toBe(false);
    expect(second.ball.legalBallInOver).toBe(1);

    // Simulate duplicate sequence insert at the DB constraint level
    await expect(
      dbClient.db.execute(
        sql`INSERT INTO balls (match_id, seq, innings_number, over_number, legal_ball_in_over, is_legal_delivery, batter_name, bowler_name, runs_batter, runs_extras, total_runs, extra_type, is_wicket, commentary_status)
            VALUES ('demo', 1, 1, 1, 1, true, 'X', 'Y', 0, 0, 0, 'none', false, 'pending')`,
      ),
    ).rejects.toThrow();

    // Simulate API restart: create a brand-new pool & DrizzleRepository
    const restartedClient = createDatabaseClient(TEST_DB_URL!);
    const restartedRepo = new DrizzleRepository(restartedClient);
    try {
      const persisted = await restartedRepo.getBallsSince("demo", 0);
      expect(persisted.map((b) => b.seq)).toEqual([1, 2]);
      expect(persisted[0]?.totalRuns).toBe(4);
      expect(persisted[1]?.extraType).toBe("wide");
    } finally {
      await restartedRepo.close();
    }
  });

  it("enforces prediction uniqueness, settles once, and survives restart", async () => {
    const user = await repo.findUserByEmail("pg-fan@example.com");
    expect(user).not.toBeNull();

    const pred = await repo.createPrediction({
      matchId: "demo",
      userId: user!.id,
      inningsNumber: 1,
      overNumber: 5,
      bucket: "6-10",
    });
    expect(pred.status).toBe("pending");

    await expect(
      repo.createPrediction({
        matchId: "demo",
        userId: user!.id,
        inningsNumber: 1,
        overNumber: 5,
        bucket: "11+",
      }),
    ).rejects.toBeInstanceOf(DuplicateError);

    const locked = await repo.lockPredictionsForOver("demo", 1, 5);
    expect(locked).toBe(1);

    const settled = await repo.settlePredictionsForOver("demo", 1, 5, 9);
    expect(settled).toHaveLength(1);
    expect(settled[0]?.pointsAwarded).toBe(10);

    // Calling settle a second time must NOT award duplicate points
    const settledAgain = await repo.settlePredictionsForOver("demo", 1, 5, 9);
    expect(settledAgain).toHaveLength(0);

    const leaderboard = await repo.getLeaderboard("demo");
    expect(leaderboard[0]?.points).toBe(10);
    expect(leaderboard[0]?.exactCount).toBe(1);
  });

  it("persists chat messages and coordinates distributed simulator locks", async () => {
    const user = await repo.findUserByEmail("pg-fan@example.com");
    await repo.createChatMessage({
      matchId: "demo",
      userId: user!.id,
      text: "Persisted live chat message!",
    });

    const history = await repo.listChatMessages("demo", 10);
    expect(history).toHaveLength(1);
    expect(history[0]?.text).toBe("Persisted live chat message!");

    // Simulator lock mutual exclusion
    const lockA = await repo.acquireSimulatorLock("demo", "node-a", 10_000);
    const lockB = await repo.acquireSimulatorLock("demo", "node-b", 10_000);
    expect(lockA).toBe(true);
    expect(lockB).toBe(false);

    await repo.releaseSimulatorLock("demo", "node-a");
    const lockBAfterRelease = await repo.acquireSimulatorLock("demo", "node-b", 10_000);
    expect(lockBAfterRelease).toBe(true);
  });

  it("rolls back cleanly when appending to a nonexistent match", async () => {
    await expect(
      repo.appendDelivery("missing-match", {
        inningsNumber: 1,
        batterName: "A",
        bowlerName: "B",
        runsBatter: 1,
        runsExtras: 0,
        extraType: "none",
        isWicket: false,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
