import { describe, expect, it } from "vitest";
import { HistoricalMatchupStore, type CricsheetMatchFile } from "./historical-matchups.js";

const SAMPLE_MATCH_1: CricsheetMatchFile = {
  info: {
    match_type: "T20",
    dates: ["2025-05-10"],
    teams: ["India", "Australia"],
  },
  innings: [
    {
      team: "India",
      overs: [
        {
          over: 0,
          deliveries: [
            { batter: "V. Kohli", bowler: "M. Starc", runs: { batter: 0, extras: 0, total: 0 } },
            { batter: "V. Kohli", bowler: "M. Starc", runs: { batter: 4, extras: 0, total: 4 } },
            {
              batter: "V. Kohli",
              bowler: "M. Starc",
              runs: { batter: 0, extras: 1, total: 1 },
              extras: { wides: 1 },
            },
            {
              batter: "V. Kohli",
              bowler: "M. Starc",
              runs: { batter: 2, extras: 1, total: 3 },
              extras: { noballs: 1 },
            },
            {
              batter: "V. Kohli",
              bowler: "M. Starc",
              runs: { batter: 0, extras: 0, total: 0 },
              wickets: [{ player_out: "V. Kohli", kind: "run out" }],
            },
          ],
        },
      ],
    },
  ],
};

const SAMPLE_MATCH_2: CricsheetMatchFile = {
  info: {
    match_type: "T20",
    dates: ["2025-11-18"],
    teams: ["India", "Australia"],
  },
  innings: [
    {
      team: "India",
      overs: [
        {
          over: 1,
          deliveries: [
            { batter: "v. kohli", bowler: "m. starc", runs: { batter: 6, extras: 0, total: 6 } },
            {
              batter: "V. Kohli",
              bowler: "M. Starc",
              runs: { batter: 0, extras: 0, total: 0 },
              wickets: [{ player_out: "V. Kohli", kind: "caught" }],
            },
          ],
        },
      ],
    },
  ],
};

describe("HistoricalMatchupStore (Cricsheet ODC-By)", () => {
  it("imports idempotently, excludes wides, ignores run-outs for bowler wickets, and counts matches", () => {
    const store = new HistoricalMatchupStore();
    expect(store.importMatch("cs-100", SAMPLE_MATCH_1)).toEqual({
      imported: true,
      deliveriesAdded: 5,
    });
    // Duplicate import is a no-op.
    expect(store.importMatch("cs-100", SAMPLE_MATCH_1)).toEqual({
      imported: false,
      deliveriesAdded: 0,
    });
    store.importMatch("cs-101", SAMPLE_MATCH_2);

    const res = store.queryMatchup("V. Kohli", "M. Starc", "T20");
    expect(res.matches).toBe(2);
    // 7 deliveries minus 1 wide = 6 balls faced (no-ball counts!).
    expect(res.ballsFaced).toBe(6);
    expect(res.runs).toBe(12);
    expect(res.fours).toBe(1);
    expect(res.sixes).toBe(1);
    expect(res.dotBalls).toBe(1);
    // Run-out is excluded; caught is credited to bowler.
    expect(res.dismissals).toBe(1);
    expect(res.strikeRate).toBe(200);
    expect(res.insufficientSample).toBe(false);
    expect(res.dateRange).toEqual({ from: "2025-05-10", to: "2025-11-18" });
    expect(res.attribution).toContain("ODC-By");
  });

  it("flags small samples as insufficient without fabricating trends", () => {
    const store = new HistoricalMatchupStore();
    store.importMatch("cs-only-1", SAMPLE_MATCH_1);
    const res = store.queryMatchup("V. Kohli", "M. Starc");
    expect(res.ballsFaced).toBe(4);
    expect(res.insufficientSample).toBe(true);
  });
});
