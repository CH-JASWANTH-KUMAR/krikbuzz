import * as React from "react";
import Link from "next/link";
import { AppIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { IS_DEMO_MODE } from "@/lib/config";
import { formatOvers, formatRunRate } from "@/lib/formatters/cricket";
import type { MatchDetail } from "@/lib/mocks/types";
import { BallPill } from "./ball-pill";

export function MatchCard({ match, featured = false }: { match: MatchDetail; featured?: boolean }) {
  const inn1 = match.innings.find((i) => i.number === 1);
  const inn2 = match.innings.find((i) => i.number === 2);

  if (featured) {
    const active = inn2 ?? inn1;
    const crr = active ? formatRunRate(active.runs, active.legalBalls) : "0.00";
    return (
      <article className="rounded-lg border border-border bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-danger/35 bg-danger-surface px-2 py-0.5 text-[10px] font-semibold tracking-wider text-danger uppercase">
              <span className="size-1.5 rounded-full bg-danger animate-live-dot" aria-hidden="true" />
              {match.status === "completed" ? "Completed" : IS_DEMO_MODE ? "Live Demo" : "Live"}
            </span>
            <span className="text-xs font-medium text-secondary-foreground">{match.series}</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <AppIcon name="map_pin" size={13} />
            {IS_DEMO_MODE ? "Sample data preview" : match.venue}
          </span>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="space-y-3">
            {inn1 && inn2 ? (
              <>
                <div className="flex items-baseline justify-between gap-4 sm:justify-start">
                  <span className="font-score text-xl font-bold text-secondary-foreground sm:w-48">
                    {inn1.teamName}
                  </span>
                  <span className="font-score text-2xl font-bold text-secondary-foreground tabular-stats">
                    {inn1.runs}/{inn1.wickets}{" "}
                    <span className="font-sans text-xs font-medium text-muted-foreground">
                      ({formatOvers(inn1.legalBalls)})
                    </span>
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4 sm:justify-start">
                  <span className="font-score text-2xl font-bold text-foreground sm:w-48 sm:text-3xl">
                    {inn2.teamName}
                  </span>
                  <span className="font-score text-4xl leading-none font-extrabold text-foreground tabular-stats sm:text-5xl">
                    {inn2.runs}/{inn2.wickets}{" "}
                    <span className="font-sans text-sm font-medium text-muted-foreground">
                      ({formatOvers(inn2.legalBalls)})
                    </span>
                  </span>
                </div>
              </>
            ) : active ? (
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 sm:justify-start">
                <span className="font-score text-2xl font-bold text-foreground sm:text-3xl">
                  {active.teamName}
                </span>
                <span className="font-score text-5xl leading-none font-extrabold text-foreground tabular-stats sm:text-6xl">
                  {active.runs}/{active.wickets}{" "}
                  <span className="font-sans text-sm font-medium text-muted-foreground">
                    ({formatOvers(active.legalBalls)} ov)
                  </span>
                </span>
              </div>
            ) : null}
            <p className="text-sm font-medium text-secondary-foreground">{match.statusNote}</p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">
            <div className="flex items-center gap-3 rounded-md border border-border bg-surface-secondary px-3.5 py-2 text-xs text-secondary-foreground">
              <span className="tabular-stats">
                CRR <strong className="ml-1 font-score text-base text-foreground">{crr}</strong>
              </span>
              {match.target && (
                <span className="border-l border-border pl-3 tabular-stats">
                  Target{" "}
                  <strong className="ml-1 font-score text-base text-foreground">
                    {match.target}
                  </strong>
                </span>
              )}
            </div>
            <Button
              asChild
              size="lg"
              className="min-h-[44px] bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary-hover"
            >
              <Link href={`/matches/${match.id}`}>
                Open Match Centre
                <AppIcon name="arrow_right" size={16} />
              </Link>
            </Button>
          </div>
        </div>

        {match.currentOverBalls.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <span className="mr-1 text-xs font-medium text-muted-foreground">Current over</span>
            {match.currentOverBalls.map((ball) => (
              <BallPill key={ball.seq} label={ball.label} eventType={ball.eventType} size="sm" />
            ))}
            <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground">
              <AppIcon name="map_pin" size={13} />
              {match.venue}
            </span>
          </div>
        )}
      </article>
    );
  }

  return (
    <article className="flex h-full flex-col justify-between rounded-lg border border-border bg-card p-5 transition-colors hover:bg-surface-secondary">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-sm border border-border bg-surface-secondary px-2 py-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            {match.status === "completed" ? "Completed" : "Upcoming"}
          </span>
          <span className="text-xs text-muted-foreground">{match.format}</span>
        </div>
        <p className="mt-2.5 text-xs font-medium text-muted-foreground">{match.series}</p>

        <div className="mt-4 space-y-2.5">
          <div className="flex items-baseline justify-between">
            <span className="font-medium text-foreground">{match.teamA.name}</span>
            {inn1 && (
              <span className="font-score text-lg font-bold text-foreground tabular-stats">
                {inn1.runs}/{inn1.wickets}{" "}
                <span className="font-sans text-xs text-muted-foreground">
                  ({formatOvers(inn1.legalBalls)})
                </span>
              </span>
            )}
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-medium text-foreground">{match.teamB.name}</span>
            {inn2 && (
              <span className="font-score text-lg font-bold text-foreground tabular-stats">
                {inn2.runs}/{inn2.wickets}{" "}
                <span className="font-sans text-xs text-muted-foreground">
                  ({formatOvers(inn2.legalBalls)})
                </span>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
        <span className="text-xs text-muted-foreground">{match.statusNote}</span>
        <Link
          href={`/matches/${match.id}`}
          className="shrink-0 text-xs font-semibold text-foreground hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring"
        >
          Details
        </Link>
      </div>
    </article>
  );
}
