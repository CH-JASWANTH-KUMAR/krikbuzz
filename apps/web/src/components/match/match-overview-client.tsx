"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { AppIcon, CricketIcon } from "@/components/icons";
import { MatchPulse } from "@/components/match/match-pulse";
import { MatchupLab } from "@/components/match/matchup-lab";
import { SmartCatchUp } from "@/components/match/smart-catchup";
import { PlayerSummary } from "@/components/scoreboard/player-summary";
import { MatchOverviewSkeleton } from "@/components/states/view-states";
import { formatOvers } from "@/lib/formatters/cricket";
import { useLiveMatchContext } from "@/providers/live-match-provider";

export function MatchOverviewClient() {
  const { match, isLoading } = useLiveMatchContext();

  if (isLoading || !match) {
    return <MatchOverviewSkeleton />;
  }

  const isProviderWithoutBbb =
    match.id !== "demo" && !match.isSampleData && match.recentBalls.length === 0;

  return (
    <div className="space-y-6">
      <SmartCatchUp match={match} />

      {/* Match facts strip */}
      <section
        aria-label="Match facts"
        className="grid gap-4 rounded-lg border border-border bg-card p-5 sm:grid-cols-3"
      >
        <div>
          <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            Venue
          </p>
          <p className="mt-1 text-sm font-medium text-foreground">{match.venue}</p>
        </div>
        <div>
          <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            Toss
          </p>
          <p className="mt-1 text-sm font-medium text-foreground">
            {match.tossSummary || "Toss details unavailable"}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            Series &amp; Format
          </p>
          <p className="mt-1 text-sm font-medium text-foreground">
            {match.series} · {match.format}
          </p>
        </div>
      </section>

      {/* Innings summary */}
      <section aria-labelledby="innings-summary-heading" className="space-y-3">
        <h2
          id="innings-summary-heading"
          className="font-score text-xl font-bold tracking-wide text-foreground"
        >
          Innings Summary
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {match.innings.map((inn) => (
            <div
              key={inn.number}
              className="flex items-center justify-between rounded-lg border border-border bg-card px-5 py-4"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Innings {inn.number}
                </p>
                <p className="mt-0.5 truncate text-base font-semibold text-foreground">
                  {inn.teamName}
                </p>
              </div>
              <div className="text-right tabular-stats">
                <p className="font-score text-2xl font-bold text-foreground">
                  {inn.runs}/{inn.wickets}
                </p>
                <p className="text-xs text-muted-foreground">{formatOvers(inn.legalBalls)} ov</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Active players when ball-by-ball / detailed state is available */}
      {!isProviderWithoutBbb ? (
        <PlayerSummary match={match} />
      ) : (
        <section
          aria-label="Provider feed coverage"
          className="rounded-lg border border-border bg-surface-secondary p-5"
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-card text-secondary-foreground">
              <CricketIcon name="scoreboard" size={18} />
            </span>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">
                Live aggregate score feed
              </h3>
              <p className="text-xs leading-relaxed text-secondary-foreground">
                Player-level live statistics, ball-by-ball commentary, and next-over predictions are
                not supplied by this provider feed. Verified match scores are synced from
                CricketData.org, and Fan Zone chat and Ask Match remain available.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Match Pulse & Matchup Lab */}
      <MatchPulse match={match} />
      <MatchupLab match={match} />

      {/* Match artwork + section shortcuts */}
      <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            {
              href: `/matches/${match.id}/scorecard`,
              title: "Scorecard",
              desc: "Batting, bowling, extras, and fall of wickets.",
              icon: "scoreboard" as const,
            },
            {
              href: `/matches/${match.id}/commentary`,
              title: "Commentary",
              desc: "Ordered ball-by-ball feed and over summaries.",
              icon: "ball" as const,
            },
            {
              href: `/matches/${match.id}/predictions`,
              title: "Predictions",
              desc: "Next-over target buckets with 10/3/0 scoring.",
              icon: "powerplay" as const,
            },
            {
              href: `/matches/${match.id}/leaderboard`,
              title: "Leaderboard",
              desc: "Match rankings, points, and correct picks.",
              icon: "leaderboard" as const,
            },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group flex flex-col justify-between rounded-lg border border-border bg-card p-4 transition-colors hover:bg-surface-secondary"
            >
              <div className="flex items-center justify-between">
                <CricketIcon name={item.icon} size={18} className="text-secondary-foreground" />
                <AppIcon
                  name="arrow_right"
                  size={14}
                  className="text-muted-foreground transition-transform group-hover:translate-x-0.5"
                />
              </div>
              <div className="mt-3">
                <p className="text-sm font-semibold text-foreground">{item.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{item.desc}</p>
              </div>
            </Link>
          ))}
        </div>

        <div className="relative hidden min-h-[190px] overflow-hidden rounded-lg border border-border bg-surface-secondary lg:block">
          <Image
            src="/images/cricket/venues/pitch-overhead.svg"
            alt="Illustrated monochrome cricket pitch diagram"
            fill
            sizes="320px"
            className="object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-background/90 to-transparent px-4 py-3">
            <p className="text-[11px] font-medium text-secondary-foreground">
              Illustrated ground diagram
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
