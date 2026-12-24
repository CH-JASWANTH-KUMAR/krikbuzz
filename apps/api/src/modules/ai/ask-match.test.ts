import { describe, expect, it } from "vitest";
import {
  buildGroundedMatchContext,
  classifyGeminiError,
  DEFAULT_GEMINI_MODEL,
} from "./provider.js";
import {
  computeRunRateFromOvers,
  oversToLegalBalls,
  parseCricApiScorecard,
} from "../cricket-data/parsers/scorecard.parser.js";

describe("Phase 8.8 — Cricket over math & scorecard parser", () => {
  it("converts cricket overs to legal balls accurately", () => {
    expect(oversToLegalBalls(12)).toBe(72);
    expect(oversToLegalBalls(12.4)).toBe(76);
    expect(computeRunRateFromOvers(76, 12.4)).toBeCloseTo(6.0, 2);
  });

  it("parses real CricAPI scorecard batting and bowling shapes", () => {
    const parsed = parseCricApiScorecard(
      {
        id: "4acbb49d-5eee-4b43-9163-9448d5c89ca2",
        status: "Haryana need 324 runs",
        tossWinner: "Haryana",
        tossChoice: "bowl",
        score: [
          { r: 367, w: 8, o: 50, inning: "Services Inning 1" },
          { r: 44, w: 1, o: 6.3, inning: "Haryana Inning 1" },
        ],
        scorecard: [
          {
            inning: "Services Inning 1",
            batting: [
              {
                batsman: { id: "p-1", name: "Mudda Abhishek Reddy" },
                "dismissal-text": "batting",
                r: 23,
                b: 30,
                "4s": 4,
                "6s": 0,
                sr: 76.67,
              },
            ],
            bowling: [
              {
                bowler: { id: "bw-1", name: "Anshul Kamboj" },
                o: 4,
                m: 1,
                r: 25,
                w: 0,
                nb: 0,
                wd: 0,
                eco: 6.2,
              },
            ],
            extras: {},
            totals: {},
          },
        ],
      },
      "4acbb49d-5eee-4b43-9163-9448d5c89ca2",
    );

    expect(parsed).not.toBeNull();
    expect(parsed?.hasBattingStats).toBe(true);
    expect(parsed?.hasBowlingStats).toBe(true);
    expect(parsed?.tossWinner).toBe("Haryana");
    expect(parsed?.innings[0]?.runs).toBe(367);
    expect(parsed?.innings[0]?.batting[0]?.isNotOut).toBe(true);
    expect(parsed?.innings[0]?.bowling[0]?.economy).toBe(6.2);
  });
});

describe("Phase 8.8 — Ask Match provider grounding & Gemini errors", () => {
  const providerCtx = {
    matchId: "cricketdata_4acbb49d-5eee-4b43-9163-9448d5c89ca2",
    source: "provider_live" as const,
    teamAName: "Services",
    teamBName: "Haryana",
    series: "Vijay Hazare Trophy",
    venue: "Bengaluru",
    format: "ODI",
    status: "live",
    statusText: "Haryana need 324 runs",
    tossSummary: "Haryana opted to bowl",
    currentInnings: 1,
    scores: [
      { inningsLabel: "Services Inning 1", inningsNumber: 1, runs: 70, wickets: 0, overs: 12 },
    ],
  };

  it("answers aggregate questions from provider scores_json without ball-by-ball records", () => {
    const wickets = buildGroundedMatchContext("How many wickets have fallen?", [], 1, {
      matchContext: providerCtx,
    });
    expect(wickets.context?.deterministicAnswer).toContain("No wickets have fallen");
    expect(wickets.context?.deterministicAnswer).toContain("70/0");

    const rr = buildGroundedMatchContext("What's the current run rate?", [], 1, {
      matchContext: providerCtx,
    });
    expect(rr.context?.deterministicAnswer).toContain("5.83");

    const toss = buildGroundedMatchContext("What was the toss decision?", [], 1, {
      matchContext: providerCtx,
    });
    expect(toss.context?.deterministicAnswer).toContain("Haryana opted to bowl");

    const venue = buildGroundedMatchContext("Where is this match being played?", [], 1, {
      matchContext: providerCtx,
    });
    expect(venue.context?.deterministicAnswer).toContain("Bengaluru");
  });

  it("returns honest capability-aware refusals when scorecard or BBB is absent", () => {
    const topScorer = buildGroundedMatchContext("Who is the top scorer?", [], 1, {
      matchContext: providerCtx,
    });
    expect(topScorer.context).toBeNull();
    expect(topScorer.refusalMessage).toContain("batting scorecard is not available");

    const prevOver = buildGroundedMatchContext("What happened in the previous over?", [], 1, {
      matchContext: providerCtx,
    });
    expect(prevOver.context).toBeNull();
    expect(prevOver.refusalMessage).toContain("Delivery-by-delivery commentary is not available");
  });

  it("defaults to gemini-3.5-flash-lite and classifies HTTP errors accurately", () => {
    expect(DEFAULT_GEMINI_MODEL).toBe("gemini-3.5-flash-lite");
    expect(classifyGeminiError({ status: 401, message: "Invalid API key" }).category).toBe("auth_error");
    expect(classifyGeminiError({ status: 404, message: "Model not found" }).category).toBe("model_not_found");
    expect(classifyGeminiError({ status: 429, message: "Rate limit" }).retryable).toBe(true);
    expect(classifyGeminiError({ status: 503, message: "Unavailable" }).retryable).toBe(true);
  });
});
