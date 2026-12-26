"use client";

import * as React from "react";
import { Scale } from "lucide-react";
import { computeMatchup, listMatchupParticipants } from "@/lib/analytics/matchups";
import type { MatchDetail } from "@/lib/mocks/types";

export function MatchupLab({ match }: { match: MatchDetail }) {
  const isProviderWithoutBbb =
    match.id !== "demo" && !match.isSampleData && match.recentBalls.length === 0;
  const { batters, bowlers } = React.useMemo(
    () => listMatchupParticipants(match.recentBalls),
    [match.recentBalls],
  );
  const [batter, setBatter] = React.useState<string>("");
  const [bowler, setBowler] = React.useState<string>("");

  const activeBatter = batter && batters.includes(batter) ? batter : (batters[0] ?? "");
  const activeBowler = bowler && bowlers.includes(bowler) ? bowler : (bowlers[0] ?? "");

  if (isProviderWithoutBbb || batters.length === 0 || bowlers.length === 0) {
    return null;
  }

  const stats = computeMatchup(match.recentBalls, activeBatter, activeBowler);

  return (
    <section
      aria-labelledby="matchup-lab-heading"
      className="rounded-lg border border-border bg-card p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="matchup-lab-heading"
          className="flex items-center gap-2 font-score text-xl font-bold tracking-wide text-foreground"
        >
          <Scale className="size-4 text-secondary-foreground" aria-hidden="true" />
          Matchup Lab
        </h2>
        <span className="text-[11px] text-muted-foreground tabular-stats">
          Sample: {stats.ballsFaced} legal/faced {stats.ballsFaced === 1 ? "ball" : "balls"} (current match)
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs">
          <span className="font-medium text-muted-foreground">Batter</span>
          <select
            value={activeBatter}
            onChange={(e) => setBatter(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {batters.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs">
          <span className="font-medium text-muted-foreground">Bowler</span>
          <select
            value={activeBowler}
            onChange={(e) => setBowler(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {bowlers.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {stats.insufficientSample ? (
        <p className="mt-4 rounded-md border border-dashed border-border bg-surface-secondary px-4 py-3 text-xs text-secondary-foreground">
          Insufficient recorded data for {activeBatter} vs {activeBowler} ({stats.ballsFaced}{" "}
          {stats.ballsFaced === 1 ? "ball" : "balls"} faced). Historical multi-match Cricsheet
          archives are not bundled in this environment.
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {[
            { label: "Runs", value: stats.runs },
            { label: "Balls", value: stats.ballsFaced },
            { label: "SR", value: stats.strikeRate },
            { label: "Dismissals", value: stats.dismissals },
            { label: "Dot %", value: `${stats.dotBallPct}%` },
            { label: "Boundary %", value: `${stats.boundaryPct}%` },
          ].map((cell) => (
            <div
              key={cell.label}
              className="rounded-md border border-border bg-surface-secondary px-3 py-2 text-center"
            >
              <p className="text-[10px] font-medium text-muted-foreground uppercase">{cell.label}</p>
              <p className="font-score text-lg font-bold text-foreground tabular-stats">
                {cell.value}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
