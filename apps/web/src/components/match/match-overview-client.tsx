"use client";

import * as React from "react";
import Link from "next/link";
import { CommentaryFeed } from "@/components/commentary/commentary-feed";
import { AppIcon, CricketIcon } from "@/components/icons";
import { PredictionsClient } from "@/components/match/match-route-clients";
import { PlayerSummary } from "@/components/scoreboard/player-summary";
import { MatchOverviewSkeleton } from "@/components/states/view-states";
import { useLiveMatchContext } from "@/providers/live-match-provider";

export function MatchOverviewClient() {
  const { match, isLoading } = useLiveMatchContext();

  if (isLoading || !match) {
    return <MatchOverviewSkeleton />;
  }

  const isProviderWithoutBbb =
    match.id !== "demo" && !match.isSampleData && match.recentBalls.length === 0;

  if (isProviderWithoutBbb) {
    return (
      <div className="space-y-6">
        <section
          aria-label="Provider feed coverage"
          className="rounded-xl border border-border bg-card p-5"
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-raised text-accent">
              <CricketIcon name="scoreboard" size={18} />
            </span>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-foreground">
                Live aggregate score feed
              </h2>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Player-level live statistics, ball-by-ball commentary, and next-over predictions are
                not available in this provider feed. The verified match score above is synced from
                CricketData.org, and Fan Zone chat and Ask Match remain available.
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="provider-innings-heading" className="space-y-3">
          <h2 id="provider-innings-heading" className="text-base font-semibold text-foreground">
            Innings summary
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {match.innings.map((inn) => (
              <div
                key={inn.number}
                className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{inn.teamName}</p>
                  <p className="text-xs text-muted-foreground">Innings {inn.number}</p>
                </div>
                <div className="text-right tabular-stats">
                  <p className="font-score text-2xl font-bold text-foreground">
                    {inn.runs}/{inn.wickets}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {Math.floor(inn.legalBalls / 6)}.{inn.legalBalls % 6} ov
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PlayerSummary match={match} />

      <PredictionsClient compact />

      <section aria-labelledby="recent-comm-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="recent-comm-heading" className="text-base font-semibold text-foreground">
            Recent commentary
          </h2>
          <Link
            href={`/matches/${match.id}/commentary`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            Full commentary
            <AppIcon name="arrow_right" size={14} />
          </Link>
        </div>
        <CommentaryFeed balls={match.recentBalls} limit={4} compact />
      </section>
    </div>
  );
}
