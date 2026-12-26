import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabaseClient, sql } from "@krikbuzz/database";
import { createApp } from "../../app.js";
import { loadEnv } from "../../config/env.js";
import { DrizzleRepository } from "../../repositories/postgres.js";
import { createLogger } from "../../utils/logger.js";
import { UnavailableAiProvider } from "../ai/provider.js";

const TEST_DB_URL = process.env.TEST_DATABASE_URL;
const describeWithPg = TEST_DB_URL ? describe : describe.skip;

describeWithPg("M4 — Two-Account Prediction Lifecycle (Real PostgreSQL)", () => {
  const dbClient = createDatabaseClient(TEST_DB_URL!);
  const repo = new DrizzleRepository(dbClient);
  const env = loadEnv({
    NODE_ENV: "test",
    JWT_SECRET: "m4-test-jwt-secret-at-least-32-chars-long!",
    USE_IN_MEMORY_REPO: "false",
    DATABASE_URL: TEST_DB_URL,
  });
  const app = createApp(env, createLogger("test"), {
    repo,
    ai: new UnavailableAiProvider(false),
  });

  const matchId = `m4-pred-${Date.now()}`;
  const emails = [
    `m4-a-${Date.now()}@example.com`,
    `m4-b-${Date.now()}@example.com`,
    `m4-c-${Date.now()}@example.com`,
  ];

  beforeAll(async () => {
    await dbClient.db.execute(
      sql`INSERT INTO matches (id, series, venue, format, status, team_a_name, team_a_code, team_b_name, team_b_code, toss_summary, current_innings, next_seq, overs_per_innings, source, cycle_number)
          VALUES (${matchId}, 'M4 Test Series', 'Test Ground', 'T20', 'live', 'Team A', 'TMA', 'Team B', 'TMB', 'Team A opt to bat', 1, 1, 20, 'simulated', 1)
          ON CONFLICT (id) DO NOTHING`,
    );
  });

  afterAll(async () => {
    await dbClient.pool.query("DELETE FROM matches WHERE id = $1", [matchId]);
    for (const email of emails) {
      await dbClient.pool.query("DELETE FROM users WHERE email = $1", [email]);
    }
    await repo.close();
  });

  it("verifies creation, duplicate prevention, lock enforcement, 10/3/0 scoring, persistence, and cycle isolation", async () => {
    const hash = await bcrypt.hash("password123", 4);
    const fanA = await repo.createUser({
      email: emails[0]!,
      passwordHash: hash,
      name: "M4 Fan A",
      role: "fan",
    });
    const fanB = await repo.createUser({
      email: emails[1]!,
      passwordHash: hash,
      name: "M4 Fan B",
      role: "fan",
    });
    const fanC = await repo.createUser({
      email: emails[2]!,
      passwordHash: hash,
      name: "M4 Fan C",
      role: "fan",
    });

    const loginA = await request(app)
      .post("/api/auth/login")
      .send({ email: emails[0], password: "password123" });
    const loginB = await request(app)
      .post("/api/auth/login")
      .send({ email: emails[1], password: "password123" });
    const loginC = await request(app)
      .post("/api/auth/login")
      .send({ email: emails[2], password: "password123" });
    const tokenA = (loginA.body as { token: string }).token;
    const tokenB = (loginB.body as { token: string }).token;
    const tokenC = (loginC.body as { token: string }).token;

    // 1. Unauthenticated and invalid buckets rejected.
    const unauth = await request(app)
      .post(`/api/matches/${matchId}/predictions`)
      .send({ innings: 1, over: 1, bucket: "6-10" });
    expect(unauth.status).toBe(401);

    const invalid = await request(app)
      .post(`/api/matches/${matchId}/predictions`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ innings: 1, over: 1, bucket: "15+" });
    expect(invalid.status).toBe(400);

    // 2. Three fans predict Over 1: A="6-10" (exact=10), B="0-5" (adjacent=3), C="11+" (adjacent=3).
    // Later in Over 2: C="0-5" when actual is 12 ("11+", wrong=0) to exercise all 3 outcomes!
    const pA = await request(app)
      .post(`/api/matches/${matchId}/predictions`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ innings: 1, over: 1, bucket: "6-10" });
    expect(pA.status).toBe(201);

    const pB = await request(app)
      .post(`/api/matches/${matchId}/predictions`)
      .set("Authorization", `Bearer ${tokenB}`)
      .send({ innings: 1, over: 1, bucket: "0-5" });
    expect(pB.status).toBe(201);

    const pC = await request(app)
      .post(`/api/matches/${matchId}/predictions`)
      .set("Authorization", `Bearer ${tokenC}`)
      .send({ innings: 1, over: 1, bucket: "11+" });
    expect(pC.status).toBe(201);

    // 3. Duplicate submission for same (match, cycle, innings, over) rejected.
    const dup = await request(app)
      .post(`/api/matches/${matchId}/predictions`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ innings: 1, over: 1, bucket: "0-5" });
    expect(dup.status).toBe(409);

    // 4. Emit 6 legal deliveries for Over 1 totaling 8 runs (bucket "6-10").
    const over1Runs = [1, 2, 1, 2, 1, 1];
    for (const r of over1Runs) {
      await repo.appendDelivery(matchId, {
        inningsNumber: 1,
        batterName: "R. Menon",
        bowlerName: "T. Iqbal",
        runsBatter: r,
        runsExtras: 0,
        extraType: "none",
        isWicket: false,
      });
    }

    // 5. Over 1 is now locked — late submission rejected.
    const late = await request(app)
      .post(`/api/matches/${matchId}/predictions`)
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ innings: 1, over: 1, bucket: "6-10" });
    expect(late.status).toBe(409);

    // 6. Settle Over 1: A gets 10 (exact), B gets 3 (adjacent), C gets 3 (adjacent).
    const settled1 = await repo.settlePredictionsForOver(matchId, 1, 1, 8);
    expect(settled1.length).toBeGreaterThanOrEqual(3);

    // 7. Submit Over 2 for C="0-5", then bowl 12 runs ("11+") -> wrong bucket (0 pts).
    const pC2 = await request(app)
      .post(`/api/matches/${matchId}/predictions`)
      .set("Authorization", `Bearer ${tokenC}`)
      .send({ innings: 1, over: 2, bucket: "0-5" });
    expect(pC2.status).toBe(201);
    for (const r of [2, 2, 2, 2, 2, 2]) {
      await repo.appendDelivery(matchId, {
        inningsNumber: 1,
        batterName: "R. Menon",
        bowlerName: "M. Curran",
        runsBatter: r,
        runsExtras: 0,
        extraType: "none",
        isWicket: false,
      });
    }
    await repo.settlePredictionsForOver(matchId, 1, 2, 12);

    // 8. Verify persistence & leaderboard ranking (ties handled deterministically).
    const lbRes = await request(app).get(`/api/matches/${matchId}/leaderboard`);
    expect(lbRes.status).toBe(200);
    const lb = (lbRes.body as { leaderboard: Array<{ userId: string; points: number; exactCount: number }> })
      .leaderboard;
    expect(lb.find((e) => e.userId === fanA.id)).toMatchObject({ points: 10, exactCount: 1 });
    expect(lb.find((e) => e.userId === fanB.id)).toMatchObject({ points: 3, exactCount: 0 });
    expect(lb.find((e) => e.userId === fanC.id)).toMatchObject({ points: 3, exactCount: 0 });

    // 9. Verify cycle isolation: Cycle 2 prediction doesn't collide with Cycle 1.
    const c2Pred = await repo.createPrediction({
      matchId,
      cycleNumber: 2,
      userId: fanA.id,
      inningsNumber: 1,
      overNumber: 1,
      bucket: "0-5",
    });
    expect(c2Pred.cycleNumber).toBe(2);
  });
});
