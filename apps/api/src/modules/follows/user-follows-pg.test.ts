import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createDatabaseClient } from "@krikbuzz/database";
import { createApp } from "../../app.js";
import { loadEnv } from "../../config/env.js";
import { DrizzleRepository } from "../../repositories/postgres.js";
import { createLogger } from "../../utils/logger.js";
import { UnavailableAiProvider } from "../ai/provider.js";
import { PostgresUserFollowsStore } from "./user-follows.js";

const TEST_DB_URL = process.env.TEST_DATABASE_URL;
const describeWithPg = TEST_DB_URL ? describe : describe.skip;

describeWithPg("user_follows PostgreSQL persistence & guest sync", () => {
  const dbClient = createDatabaseClient(TEST_DB_URL!);
  const repo = new DrizzleRepository(dbClient);
  const followsStore = new PostgresUserFollowsStore(dbClient.pool);
  const env = loadEnv({
    NODE_ENV: "test",
    JWT_SECRET: "follows-test-jwt-secret-at-least-32-chars!",
    USE_IN_MEMORY_REPO: "false",
    DATABASE_URL: TEST_DB_URL,
  });
  const app = createApp(env, createLogger("test"), {
    repo,
    followsStore,
    ai: new UnavailableAiProvider(false),
  });
  const emails = [
    `follow-a-${Date.now()}@example.com`,
    `follow-b-${Date.now()}@example.com`,
  ];

  afterAll(async () => {
    for (const email of emails) {
      await dbClient.pool.query("DELETE FROM users WHERE email = $1", [email]);
    }
    await repo.close();
  });

  it("enforces auth, prevents duplicates, isolates users, and merges guest follows idempotently", async () => {
    const hash = await bcrypt.hash("password123", 4);
    await repo.createUser({ email: emails[0]!, passwordHash: hash, name: "Fan A", role: "fan" });
    await repo.createUser({ email: emails[1]!, passwordHash: hash, name: "Fan B", role: "fan" });

    const loginA = await request(app)
      .post("/api/auth/login")
      .send({ email: emails[0], password: "password123" });
    const loginB = await request(app)
      .post("/api/auth/login")
      .send({ email: emails[1], password: "password123" });
    const tokenA = (loginA.body as { token: string }).token;
    const tokenB = (loginB.body as { token: string }).token;

    // 1. Unauthenticated access rejected.
    expect((await request(app).get("/api/me/follows")).status).toBe(401);

    // 2. Follow team + duplicate follow does not create duplicate row.
    const add1 = await request(app)
      .post("/api/me/follows")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ kind: "team", entityId: "Sri Lanka Women", label: "Sri Lanka Women" });
    expect(add1.status).toBe(201);
    await request(app)
      .post("/api/me/follows")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ kind: "team", entityId: "Sri Lanka Women", label: "Sri Lanka Women" });

    // 3. Guest-to-account sync merges cleanly without duplicating existing team.
    const synced = await request(app)
      .put("/api/me/follows/sync")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({
        items: [
          { kind: "team", entityId: "Sri Lanka Women", label: "Sri Lanka Women" },
          { kind: "team", entityId: "Australia Women", label: "Australia Women" },
          { kind: "competition", entityId: "Vijay Hazare Trophy", label: "Vijay Hazare Trophy" },
        ],
      });
    expect(synced.status).toBe(200);
    const listA = (synced.body as { follows: Array<{ kind: string; entityId: string }> }).follows;
    expect(listA).toHaveLength(3);

    // 4. Cross-user isolation: Fan B sees 0 follows.
    const listB = await request(app)
      .get("/api/me/follows")
      .set("Authorization", `Bearer ${tokenB}`);
    expect((listB.body as { follows: unknown[] }).follows).toHaveLength(0);

    // 5. Unfollow removes exactly one item.
    const del = await request(app)
      .delete("/api/me/follows")
      .set("Authorization", `Bearer ${tokenA}`)
      .send({ kind: "team", entityId: "Australia Women" });
    expect((del.body as { removed: number }).removed).toBe(1);
    const afterDel = await request(app)
      .get("/api/me/follows")
      .set("Authorization", `Bearer ${tokenA}`);
    expect((afterDel.body as { follows: unknown[] }).follows).toHaveLength(2);
  });
});
