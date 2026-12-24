import bcrypt from "bcryptjs";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { buildGroundedAnswer, INSUFFICIENT_DATA_MESSAGE, type AiProvider } from "./modules/ai/provider.js";
import { signAccessToken } from "./modules/auth/jwt.js";
import { InMemoryRepository } from "./repositories/memory.js";
import { createLogger } from "./utils/logger.js";

const TEST_JWT_SECRET = "test-secret-key-with-plenty-of-length-123456";

function createTestAi(): AiProvider {
  return {
    isConfigured: () => true,
    moderateMessage: (text) =>
      Promise.resolve(
        /abuse|toxic/i.test(text)
          ? { allowed: false, reason: "Abusive language detected." }
          : { allowed: true },
      ),
    generateBallCommentary: (ball) =>
      Promise.resolve(`${ball.bowlerName} to ${ball.batterName}: ${ball.totalRuns} runs.`),
    answerMatchQuestion: (question, balls, currentInnings) =>
      Promise.resolve(buildGroundedAnswer(question, balls, currentInnings) ?? INSUFFICIENT_DATA_MESSAGE),
  };
}

function setup() {
  const env = loadEnv({
    NODE_ENV: "test",
    JWT_SECRET: TEST_JWT_SECRET,
  });
  const logger = createLogger("test");
  const repo = new InMemoryRepository();
  const ai = createTestAi();
  const app = createApp(env, logger, { repo, ai });
  return { app, repo };
}

describe("API integration (auth, RBAC, predictions, leaderboard, chat, ask)", () => {
  it("handles signup, duplicate email, login, and invalid password", async () => {
    const { app } = setup();

    const signup = await request(app).post("/api/auth/signup").send({
      email: "fan@example.com",
      password: "secure-password",
      name: "Cricket Fan",
      role: "admin", // Must be ignored server-side!
    });
    expect(signup.status).toBe(201);
    const signupBody = signup.body as { token: string; user: { role: string } };
    expect(typeof signupBody.token).toBe("string");
    expect(signupBody.user.role).toBe("fan");

    const dup = await request(app).post("/api/auth/signup").send({
      email: "fan@example.com",
      password: "secure-password",
      name: "Duplicate",
    });
    expect(dup.status).toBe(409);

    const badLogin = await request(app).post("/api/auth/login").send({
      email: "fan@example.com",
      password: "wrong-password",
    });
    expect(badLogin.status).toBe(401);

    const goodLogin = await request(app).post("/api/auth/login").send({
      email: "fan@example.com",
      password: "secure-password",
    });
    expect(goodLogin.status).toBe(200);
    expect(typeof (goodLogin.body as { token: string }).token).toBe("string");
  });

  it("enforces admin role server-side on POST /api/matches/:id/simulate", async () => {
    const { app, repo } = setup();

    const unauth = await request(app).post("/api/matches/demo/simulate").send({});
    expect(unauth.status).toBe(401);

    const fanRes = await request(app).post("/api/auth/signup").send({
      email: "normal@example.com",
      password: "secure-password",
      name: "Normal Fan",
    });
    const fanToken = (fanRes.body as { token: string }).token;
    const forbidden = await request(app)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({});
    expect(forbidden.status).toBe(403);

    const adminUser = await repo.createUser({
      email: "admin@example.com",
      passwordHash: await bcrypt.hash("admin-password", 4),
      name: "Admin",
      role: "admin",
    });
    const adminToken = await signAccessToken(
      { sub: adminUser.id, email: adminUser.email, name: adminUser.name, role: "admin" },
      TEST_JWT_SECRET,
    );
    const allowed = await request(app)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ count: 1 });
    expect(allowed.status).toBe(202);
    expect((allowed.body as { generatedSeqs: number[] }).generatedSeqs).toEqual([1]);
  });

  it("handles predictions, duplicate rejection, lock enforcement, and leaderboard scoring", async () => {
    const { app, repo } = setup();
    const signup = await request(app).post("/api/auth/signup").send({
      email: "pred@example.com",
      password: "secure-password",
      name: "Predictor",
    });
    const token = (signup.body as { token: string }).token;

    const created = await request(app)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${token}`)
      .send({ innings: 1, over: 2, bucket: "6-10" });
    expect(created.status).toBe(201);

    // Unauthenticated read of /predictions/me must fail with 401
    const unauthMine = await request(app).get("/api/matches/demo/predictions/me");
    expect(unauthMine.status).toBe(401);

    // Authenticated read returns user's persisted prediction
    const mineBeforeSettle = await request(app)
      .get("/api/matches/demo/predictions/me")
      .set("Authorization", `Bearer ${token}`);
    expect(mineBeforeSettle.status).toBe(200);
    expect(
      (mineBeforeSettle.body as { predictions: Array<{ overNumber: number; bucket: string }> })
        .predictions,
    ).toEqual([expect.objectContaining({ overNumber: 2, bucket: "6-10" })]);

    const dup = await request(app)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${token}`)
      .send({ innings: 1, over: 2, bucket: "11+" });
    expect(dup.status).toBe(409);

    // Settle over 2 with 8 runs -> exact match ("6-10") = 10 pts
    await repo.settlePredictionsForOver("demo", 1, 2, 8);
    const mineAfterSettle = await request(app)
      .get("/api/matches/demo/predictions/me")
      .set("Authorization", `Bearer ${token}`);
    expect(mineAfterSettle.status).toBe(200);
    expect(
      (mineAfterSettle.body as { predictions: Array<{ status: string; pointsAwarded: number }> })
        .predictions[0],
    ).toMatchObject({ status: "settled", pointsAwarded: 10 });

    const board = await request(app).get("/api/matches/demo/leaderboard");
    expect(board.status).toBe(200);
    expect((board.body as { leaderboard: Array<{ points: number }> }).leaderboard[0]?.points).toBe(
      10,
    );

    // Starting over 3 locks predictions for over 3
    await repo.appendDelivery("demo", {
      inningsNumber: 1,
      batterName: "R. Menon",
      bowlerName: "T. Iqbal",
      runsBatter: 1,
      runsExtras: 0,
      extraType: "none",
      isWicket: false,
    });
    const locked = await request(app)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${token}`)
      .send({ innings: 1, over: 1, bucket: "0-5" });
    expect(locked.status).toBe(409);
    expect((locked.body as { error: { code: string } }).error.code).toBe("PREDICTION_LOCKED");
  });

  it("enforces chat auth, AI moderation (422), and rate limit (429)", async () => {
    const { app } = setup();

    const unauth = await request(app).post("/api/matches/demo/chat").send({ text: "hi" });
    expect(unauth.status).toBe(401);

    const signup = await request(app).post("/api/auth/signup").send({
      email: "chat@example.com",
      password: "secure-password",
      name: "Chatter",
    });
    const token = (signup.body as { token: string }).token;

    const moderated = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "this is toxic" });
    expect(moderated.status).toBe(422);

    // Moderated attempt counts toward the 5 / 10s rate limit window to protect AI quota.
    for (let i = 1; i <= 4; i += 1) {
      const res = await request(app)
        .post("/api/matches/demo/chat")
        .set("Authorization", `Bearer ${token}`)
        .send({ text: `Message ${i}` });
      expect(res.status).toBe(201);
    }
    const limited = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Message 5" });
    expect(limited.status).toBe(429);

    // Rejected message must never appear in persisted chat history
    const history = await request(app).get("/api/matches/demo/chat");
    expect(history.status).toBe(200);
    const texts = (history.body as { messages: Array<{ text: string }> }).messages.map(
      (m) => m.text,
    );
    expect(texts).not.toContain("this is toxic");
    expect(texts).toHaveLength(4);
  });

  it("fails closed with HTTP 503 when AI moderation is not configured", async () => {
    const env = loadEnv({
      NODE_ENV: "test",
      JWT_SECRET: TEST_JWT_SECRET,
      ALLOW_DEV_MODERATION_FALLBACK: "false",
    });
    const app = createApp(env, createLogger("test"), { repo: new InMemoryRepository() });
    const signup = await request(app).post("/api/auth/signup").send({
      email: "unavail@example.com",
      password: "secure-password",
      name: "Fan",
    });
    const token = (signup.body as { token: string }).token;
    const res = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Hello match!" });
    expect(res.status).toBe(503);
    expect((res.body as { error: { code: string } }).error.code).toBe("MODERATION_NOT_CONFIGURED");
  });

  it("grounds Ask the Match answers in stored deliveries and refuses unsupported facts", async () => {
    const { app, repo } = setup();
    await repo.appendDelivery("demo", {
      inningsNumber: 1,
      batterName: "R. Menon",
      bowlerName: "T. Iqbal",
      runsBatter: 6,
      runsExtras: 0,
      extraType: "none",
      isWicket: false,
    });

    const supported = await request(app)
      .post("/api/matches/demo/ask")
      .send({ question: "Who is the top scorer?" });
    expect(supported.status).toBe(200);
    const supportedBody = supported.body as { answer: string };
    expect(supportedBody.answer).toContain("R. Menon");
    expect(supportedBody.answer).toContain("6");

    const unsupported = await request(app)
      .post("/api/matches/demo/ask")
      .send({ question: "Who will win the next World Cup?" });
    expect(unsupported.status).toBe(200);
    expect((unsupported.body as { answer: string }).answer).toBe(INSUFFICIENT_DATA_MESSAGE);
  });
});
