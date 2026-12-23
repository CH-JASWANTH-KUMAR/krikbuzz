import { describe, expect, it } from "vitest";
import { PREDICTION_BUCKETS, PREDICTION_POINTS, WS_EVENTS } from "../constants/index.js";
import {
  ballEventTypeSchema,
  healthResponseSchema,
  matchStatusSchema,
  predictionBucketSchema,
  sequenceNumberSchema,
  userRoleSchema,
  wsBallEventSchema,
  wsEnvelopeSchema,
} from "./index.js";

describe("@krikbuzz/shared schemas & constants", () => {
  it("validates healthResponseSchema strictly", () => {
    expect(healthResponseSchema.parse({ status: "ok" })).toEqual({ status: "ok" });
    expect(healthResponseSchema.safeParse({ status: "error" }).success).toBe(false);
    expect(healthResponseSchema.safeParse({}).success).toBe(false);
  });

  it("validates user roles", () => {
    expect(userRoleSchema.parse("fan")).toBe("fan");
    expect(userRoleSchema.parse("admin")).toBe("admin");
    expect(userRoleSchema.safeParse("superadmin").success).toBe(false);
  });

  it("validates match status enum values", () => {
    expect(matchStatusSchema.parse("upcoming")).toBe("upcoming");
    expect(matchStatusSchema.parse("live")).toBe("live");
    expect(matchStatusSchema.parse("innings_break")).toBe("innings_break");
    expect(matchStatusSchema.parse("completed")).toBe("completed");
    expect(matchStatusSchema.safeParse("paused").success).toBe(false);
  });

  it("validates prediction buckets and scoring constants", () => {
    expect(PREDICTION_BUCKETS).toEqual(["0-5", "6-10", "11+"]);
    expect(PREDICTION_POINTS).toEqual({ EXACT: 10, ADJACENT: 3, MISS: 0 });
    expect(predictionBucketSchema.parse("0-5")).toBe("0-5");
    expect(predictionBucketSchema.parse("6-10")).toBe("6-10");
    expect(predictionBucketSchema.parse("11+")).toBe("11+");
    expect(predictionBucketSchema.safeParse("12+").success).toBe(false);
  });

  it("validates ball event types", () => {
    expect(ballEventTypeSchema.parse("four")).toBe("four");
    expect(ballEventTypeSchema.parse("wicket")).toBe("wicket");
    expect(ballEventTypeSchema.parse("no_ball")).toBe("no_ball");
    expect(ballEventTypeSchema.safeParse("home_run").success).toBe(false);
  });

  it("validates non-negative integer sequence numbers", () => {
    expect(sequenceNumberSchema.parse(0)).toBe(0);
    expect(sequenceNumberSchema.parse(26)).toBe(26);
    expect(sequenceNumberSchema.safeParse(-1).success).toBe(false);
    expect(sequenceNumberSchema.safeParse(1.5).success).toBe(false);
    expect(sequenceNumberSchema.safeParse("26").success).toBe(false);
  });

  it("validates Round 2 WebSocket ball event minimum contract", () => {
    expect(WS_EVENTS.BALL).toBe("ball");
    const valid = wsBallEventSchema.parse({ type: "ball", seq: 26, runs: 4 });
    expect(valid.type).toBe("ball");
    expect(valid.seq).toBe(26);
    expect(valid.runs).toBe(4);
    expect(wsBallEventSchema.safeParse({ type: "ball_event", seq: 26 }).success).toBe(false);
    expect(wsBallEventSchema.safeParse({ type: "ball" }).success).toBe(false);
  });

  it("validates wsEnvelopeSchema", () => {
    const envelope = {
      type: "ball",
      timestamp: "2026-12-23T09:00:00.000Z",
      matchId: "demo",
      seq: 26,
      payload: { runs: 6 },
    };
    expect(wsEnvelopeSchema.parse(envelope)).toEqual(envelope);
    expect(wsEnvelopeSchema.safeParse({ ...envelope, timestamp: "not-a-date" }).success).toBe(false);
    expect(wsEnvelopeSchema.safeParse({ ...envelope, seq: -5 }).success).toBe(false);
    expect(wsEnvelopeSchema.safeParse({ ...envelope, type: "" }).success).toBe(false);
  });
});
