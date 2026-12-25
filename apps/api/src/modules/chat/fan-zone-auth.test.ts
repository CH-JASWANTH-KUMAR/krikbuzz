import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { loadEnv } from "../../config/env.js";
import { UnavailableAiProvider } from "../ai/provider.js";
import { InMemoryRepository } from "../../repositories/memory.js";
import { createLogger } from "../../utils/logger.js";

function makeTestApp() {
  const env = loadEnv({
    NODE_ENV: "test",
    JWT_SECRET: "test-jwt-secret-for-fan-zone-auth-32chars!",
    ALLOW_DEV_MODERATION_FALLBACK: "true",
    USE_IN_MEMORY_REPO: "true",
  });
  const repo = new InMemoryRepository();
  const ai = new UnavailableAiProvider(true);
  const logger = createLogger("test");
  const app = createApp(env, logger, { repo, ai });
  return { app, repo };
}

describe("Phase 8.9 — Fan Zone auth, stale JWT & isolation", () => {
  it("persists chat for a valid user and enforces cross-match isolation", async () => {
    const { app, repo } = makeTestApp();
    await repo.upsertProviderMatch({
      provider: "cricketdata",
      externalMatchId: "match-real-1",
      internalId: "cricketdata_match-real-1",
      seriesId: null,
      series: "Test Series",
      name: "Team A vs Team B",
      format: "ODI",
      status: "live",
      statusText: "Live",
      venue: "Bengaluru",
      scheduledAt: null,
      teamA: { name: "Team A", code: "TMA" },
      teamB: { name: "Team B", code: "TMB" },
      scores: [],
      matchStarted: true,
      matchEnded: false,
      bbbEnabled: false,
      hasSquad: false,
      lastSyncedAt: new Date().toISOString(),
    });

    const signup = await request(app)
      .post("/api/auth/signup")
      .send({ email: "fan1@example.com", password: "password123", name: "Fan One" });
    expect(signup.status).toBe(201);
    const token = (signup.body as { token: string }).token;

    const postDemo = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Great bowling spell!" });
    expect(postDemo.status).toBe(201);
    expect((postDemo.body as { message: { userName: string } }).message.userName).toBe("Fan One");

    const demoHistory = await request(app).get("/api/matches/demo/chat");
    expect((demoHistory.body as { messages: unknown[] }).messages).toHaveLength(1);

    const providerHistory = await request(app).get("/api/matches/cricketdata_match-real-1/chat");
    expect((providerHistory.body as { messages: unknown[] }).messages).toHaveLength(0);
  });

  it("returns HTTP 401 AUTH_SESSION_INVALID for a stale JWT whose user no longer exists", async () => {
    const { app, repo } = makeTestApp();
    const signup = await request(app)
      .post("/api/auth/signup")
      .send({ email: "stale@example.com", password: "password123", name: "Stale User" });
    expect(signup.status).toBe(201);
    const { token, user } = signup.body as { token: string; user: { id: string } };

    // Simulate database reset / user deletion leaving a stale JWT in the client.
    repo.deleteUserById(user.id);

    const res = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Hello from stale session" });

    expect(res.status).toBe(401);
    expect((res.body as { error: { code: string } }).error.code).toBe("AUTH_SESSION_INVALID");

    const history = await request(app).get("/api/matches/demo/chat");
    expect((history.body as { messages: unknown[] }).messages).toHaveLength(0);
  });

  it("rejects abusive chat with HTTP 422 and enforces 5 msgs / 10s rate limit", async () => {
    const { app } = makeTestApp();
    const signup = await request(app)
      .post("/api/auth/signup")
      .send({ email: "fan2@example.com", password: "password123", name: "Fan Two" });
    const token = (signup.body as { token: string }).token;

    const abusive = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "You are an idiot" });
    expect(abusive.status).toBe(422);

    for (let i = 0; i < 4; i += 1) {
      const ok = await request(app)
        .post("/api/matches/demo/chat")
        .set("Authorization", `Bearer ${token}`)
        .send({ text: `Clean message ${i + 1}` });
      expect(ok.status).toBe(201);
    }

    const sixth = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Sixth request in window" });
    expect(sixth.status).toBe(429);
  });

  it("enforces independent 20/10s reaction rate limit without blocking chat", async () => {
    const { app } = makeTestApp();
    const signup = await request(app)
      .post("/api/auth/signup")
      .send({ email: "reactor@example.com", password: "password123", name: "Reactor" });
    const token = (signup.body as { token: string }).token;

    for (let i = 0; i < 20; i += 1) {
      const rx = await request(app)
        .post("/api/matches/demo/reactions")
        .set("Authorization", `Bearer ${token}`)
        .send({ reaction: "fire" });
      expect(rx.status).toBe(202);
    }

    const twentyFirst = await request(app)
      .post("/api/matches/demo/reactions")
      .set("Authorization", `Bearer ${token}`)
      .send({ reaction: "clap" });
    expect(twentyFirst.status).toBe(429);
    expect((twentyFirst.body as { error: { code: string } }).error.code).toBe(
      "REACTION_RATE_LIMITED",
    );

    // Chat limiter is independent of the reaction limiter.
    const chatRes = await request(app)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${token}`)
      .send({ text: "Still allowed to chat!" });
    expect(chatRes.status).toBe(201);
  });
});
