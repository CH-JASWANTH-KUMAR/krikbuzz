"use client";

import * as React from "react";
import { Activity } from "lucide-react";
import { formatOvers, formatRunRate } from "@/lib/formatters/cricket";
import type { BallRecord, MatchDetail } from "@/lib/mocks/types";

interface OverPoint {
  over: number;
  runs: number;
  cumulative: number;
  wickets: number;
}

function buildOverSeries(balls: BallRecord[], innings: number): OverPoint[] {
  const innBalls = balls.filter((b) => b.innings === innings).sort((a, b) => a.seq - b.seq);
  const byOver = new Map<number, { runs: number; wickets: number }>();
  for (const b of innBalls) {
    const cur = byOver.get(b.overNumber) ?? { runs: 0, wickets: 0 };
    cur.runs += b.runs;
    if (b.isWicket) cur.wickets += 1;
    byOver.set(b.overNumber, cur);
  }
  let cumulative = 0;
  return [...byOver.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([over, stat]) => {
      cumulative += stat.runs;
      return { over, runs: stat.runs, cumulative, wickets: stat.wickets };
    });
}

function computeChasePressure(match: MatchDetail): {
  level: "Low" | "Moderate" | "High" | "Critical";
  factors: string[];
} | null {
  if (match.currentInnings !== 2 || !match.target) return null;
  const inn2 = match.innings.find((i) => i.number === 2);
  if (!inn2) return null;
  const legal = inn2.legalBalls;
  const remBalls = Math.max(0, 120 - legal);
  const runsNeeded = Math.max(0, match.target - inn2.runs);
  const wktsLeft = Math.max(0, 10 - inn2.wickets);
  const crr = legal > 0 ? (inn2.runs / legal) * 6 : 0;
  const rrr = remBalls > 0 ? (runsNeeded / remBalls) * 6 : 0;
  const gap = rrr - crr;

  let score = 0;
  if (gap > 4) score += 2;
  else if (gap > 1.5) score += 1;
  if (wktsLeft <= 3) score += 2;
  else if (wktsLeft <= 5) score += 1;
  if (remBalls <= 18 && runsNeeded > 24) score += 1;

  const level = score >= 4 ? "Critical" : score >= 3 ? "High" : score >= 1 ? "Moderate" : "Low";
  return {
    level,
    factors: [
      `CRR ${formatRunRate(inn2.runs, legal)}`,
      `RRR ${remBalls > 0 ? ((runsNeeded / remBalls) * 6).toFixed(2) : "-"}`,
      `${wktsLeft} wickets left`,
      `${remBalls} balls left`,
    ],
  };
}

export function MatchPulse({ match }: { match: MatchDetail }) {
  const isProviderWithoutBbb =
    match.id !== "demo" && !match.isSampleData && match.recentBalls.length === 0;
  if (isProviderWithoutBbb) return null;

  const inn1 = buildOverSeries(match.recentBalls, 1);
  const inn2 = buildOverSeries(match.recentBalls, 2);
  const activeSeries = match.currentInnings === 2 && inn2.length > 0 ? inn2 : inn1;
  const maxOver = Math.max(1, ...inn1.map((p) => p.over), ...inn2.map((p) => p.over));
  const maxCum = Math.max(10, ...inn1.map((p) => p.cumulative), ...inn2.map((p) => p.cumulative));
  const maxOverRuns = Math.max(6, ...activeSeries.map((p) => p.runs));
  const pressure = computeChasePressure(match);

  const polyline = (series: OverPoint[]) =>
    series
      .map((pt) => {
        const x = (pt.over / maxOver) * 280 + 20;
        const y = 100 - (pt.cumulative / maxCum) * 84;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");

  const momentum = match.recentBalls
    .filter((b) => b.isWicket || b.runs >= 4)
    .slice(-8)
    .reverse();

  return (
    <section aria-labelledby="match-pulse-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="match-pulse-heading"
          className="flex items-center gap-2 font-score text-xl font-bold tracking-wide text-foreground"
        >
          <Activity className="size-4 text-secondary-foreground" aria-hidden="true" />
          Match Pulse
        </h2>
        <span className="text-[11px] text-muted-foreground">
          Derived from persisted deliveries
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Worm Graph */}
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-foreground uppercase">Worm Progression</h3>
            <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
              {inn1.length > 0 && <span>Inn 1: {inn1[inn1.length - 1]!.cumulative}</span>}
              {inn2.length > 0 && <span>Inn 2: {inn2[inn2.length - 1]!.cumulative}</span>}
            </div>
          </div>
          {inn1.length === 0 && inn2.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">No overs recorded yet.</p>
          ) : (
            <svg
              viewBox="0 0 320 115"
              role="img"
              aria-label={`Worm graph comparing cumulative runs across ${maxOver} overs`}
              className="h-32 w-full"
            >
              <line x1="20" y1="100" x2="305" y2="100" stroke="currentColor" strokeOpacity="0.2" />
              <line x1="20" y1="16" x2="20" y2="100" stroke="currentColor" strokeOpacity="0.2" />
              {inn1.length > 0 && (
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.45"
                  strokeWidth="2"
                  points={`20,100 ${polyline(inn1)}`}
                />
              )}
              {inn2.length > 0 && (
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  points={`20,100 ${polyline(inn2)}`}
                />
              )}
            </svg>
          )}
        </div>

        {/* Manhattan Chart */}
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-foreground uppercase">
              Manhattan (Innings {match.currentInnings === 2 && inn2.length > 0 ? 2 : 1})
            </h3>
            <span className="text-[10px] text-muted-foreground">Runs per over (red = wicket)</span>
          </div>
          {activeSeries.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">No overs recorded yet.</p>
          ) : (
            <div
              role="img"
              aria-label={`Manhattan bar chart for ${activeSeries.length} overs`}
              className="flex h-32 items-end gap-1.5 overflow-x-auto pt-4"
            >
              {activeSeries.map((pt) => (
                <div key={pt.over} className="flex min-w-[20px] flex-1 flex-col items-center gap-1">
                  <span className="text-[9px] text-muted-foreground tabular-stats">{pt.runs}</span>
                  <div
                    title={`Over ${pt.over}: ${pt.runs} runs, ${pt.wickets} wickets`}
                    className={
                      pt.wickets > 0
                        ? "w-full rounded-t-sm bg-danger/80"
                        : "w-full rounded-t-sm bg-foreground/80"
                    }
                    style={{ height: `${Math.max(8, (pt.runs / maxOverRuns) * 76)}px` }}
                  />
                  <span className="text-[9px] text-muted-foreground tabular-stats">{pt.over}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Rule-based Chase Pressure Indicator (NOT win probability) */}
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-foreground uppercase">
              {pressure ? "Chase Pressure Indicator" : "Innings Context"}
            </h3>
            <span className="text-[10px] text-muted-foreground">
              {pressure ? "Rule-based heuristic" : "First innings"}
            </span>
          </div>
          {pressure ? (
            <div className="mt-3 space-y-2">
              <p
                className={
                  pressure.level === "Critical" || pressure.level === "High"
                    ? "font-score text-2xl font-bold text-danger"
                    : "font-score text-2xl font-bold text-foreground"
                }
              >
                {pressure.level} Pressure
              </p>
              <div className="flex flex-wrap gap-1.5">
                {pressure.factors.map((f) => (
                  <span
                    key={f}
                    className="rounded-sm border border-border bg-surface-secondary px-2 py-0.5 text-[11px] text-secondary-foreground tabular-stats"
                  >
                    {f}
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Transparent rule-based indicator using CRR, RRR, wickets and balls remaining. Not a
                win-probability prediction.
              </p>
            </div>
          ) : (
            <p className="mt-3 text-xs text-secondary-foreground tabular-stats">
              Current partnership: {match.partnership.runs} runs ({match.partnership.balls} balls) ·{" "}
              {formatOvers(match.innings[0]?.legalBalls ?? 0)} overs completed.
            </p>
          )}
        </div>

        {/* Momentum Timeline */}
        <div className="rounded-lg border border-border bg-card p-4">
          <h3 className="mb-2 text-xs font-semibold text-foreground uppercase">
            Recent Momentum Events
          </h3>
          {momentum.length === 0 ? (
            <p className="text-xs text-muted-foreground">No boundaries or wickets yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {momentum.slice(0, 5).map((b) => (
                <li key={b.seq} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-secondary-foreground">
                    <span className="mr-2 font-mono text-[10px] text-muted-foreground tabular-stats">
                      {b.overLabel}
                    </span>
                    {b.batter} vs {b.bowler}
                  </span>
                  <span
                    className={
                      b.isWicket
                        ? "shrink-0 rounded-sm bg-danger-surface px-1.5 py-0.5 text-[10px] font-semibold text-danger"
                        : "shrink-0 rounded-sm border border-border bg-surface-secondary px-1.5 py-0.5 text-[10px] font-semibold text-foreground"
                    }
                  >
                    {b.isWicket ? "WICKET" : `${b.runs} RUNS`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
