import * as React from "react";
import { formatEconomy, formatOvers, formatStrikeRate } from "@/lib/formatters/cricket";
import type { MatchDetail } from "@/lib/mocks/types";

export function PlayerSummary({ match }: { match: MatchDetail }) {
  const activeInnings = match.innings.find((i) => i.number === match.currentInnings);
  if (!activeInnings) return null;

  // Cricket invariant: CURRENT BATTERS may show at most 2 active batters at the crease.
  const activeBatters = activeInnings.batting.filter((b) => !b.isOut).slice(-2);
  const currentBowler =
    activeInnings.bowling.find((b) => b.isCurrent) ?? activeInnings.bowling[0];

  return (
    <section
      aria-label="Current batters and bowler"
      className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:p-5 md:grid-cols-2"
    >
      <div>
        <h2 className="text-xs font-semibold tracking-wide text-text-subtle uppercase">
          Current batters
        </h2>
        <ul className="mt-2.5 divide-y divide-border/70">
          {activeBatters.map((batter) => (
            <li
              key={batter.id}
              className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {batter.name}
                  {batter.onStrike && (
                    <span
                      className="ml-1.5 inline-block rounded bg-surface-selected px-1.5 py-0.5 text-[10px] font-bold text-accent"
                      aria-label="On strike"
                    >
                      Strike
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground tabular-stats">
                  {batter.fours} fours · {batter.sixes} sixes · SR{" "}
                  {formatStrikeRate(batter.runs, batter.balls)}
                </p>
              </div>
              <p className="shrink-0 font-score text-2xl font-bold text-foreground tabular-stats">
                {batter.runs}
                <span className="ml-1 font-sans text-xs font-medium text-muted-foreground">
                  ({batter.balls})
                </span>
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-border pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-5">
        <h2 className="text-xs font-semibold tracking-wide text-text-subtle uppercase">
          Current bowler
        </h2>
        {currentBowler ? (
          <div className="mt-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{currentBowler.name}</p>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-stats">
                {formatOvers(currentBowler.legalBalls)} ov · {currentBowler.maidens} M · Econ{" "}
                {formatEconomy(currentBowler.runs, currentBowler.legalBalls)}
              </p>
            </div>
            <p className="shrink-0 font-score text-2xl font-bold text-foreground tabular-stats">
              {currentBowler.wickets}/{currentBowler.runs}
            </p>
          </div>
        ) : (
          <p className="mt-2.5 text-sm text-muted-foreground">Bowler not assigned yet.</p>
        )}

        <div className="mt-4 flex items-center justify-between rounded-lg bg-surface-raised px-3 py-2 text-xs">
          <span className="text-muted-foreground">Partnership</span>
          <span className="font-semibold text-foreground tabular-stats">
            {match.partnership.runs} runs ({match.partnership.balls} balls)
          </span>
        </div>
      </div>
    </section>
  );
}
