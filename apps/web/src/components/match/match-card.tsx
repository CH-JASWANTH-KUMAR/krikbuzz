import * as React from "react";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
      <article className="match-hero-gradient rounded-2xl border border-primary/45 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="gap-1.5 border-transparent bg-danger-solid px-2.5 py-0.5 text-xs font-semibold text-white">
              <span className="size-1.5 rounded-full bg-white animate-live-dot" aria-hidden="true" />
              {match.status === "completed" ? "Completed" : IS_DEMO_MODE ? "Live Demo" : "Live"}
            </Badge>
            <span className="text-xs font-medium text-foreground/90">{match.series}</span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-background/40 px-2.5 py-0.5 text-xs font-medium text-foreground/90">
            <MapPin className="size-3" aria-hidden="true" />
            {IS_DEMO_MODE ? "Sample data preview" : match.venue}
          </span>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="space-y-3">
            {inn1 && inn2 ? (
              <>
                <div className="flex items-baseline justify-between gap-4 sm:justify-start">
                  <span className="font-score text-xl font-bold text-foreground/85 sm:w-44">
                    {inn1.teamName}
                  </span>
                  <span className="font-score text-2xl font-bold text-foreground/85 tabular-stats">
                    {inn1.runs}/{inn1.wickets}{" "}
                    <span className="font-sans text-sm font-medium text-foreground/75">
                      ({formatOvers(inn1.legalBalls)})
                    </span>
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-4 sm:justify-start">
                  <span className="font-score text-2xl font-bold text-foreground sm:w-44 sm:text-3xl">
                    {inn2.teamName}
                  </span>
                  <span className="font-score text-4xl leading-none font-extrabold text-foreground tabular-stats sm:text-5xl">
                    {inn2.runs}/{inn2.wickets}{" "}
                    <span className="font-sans text-base font-semibold text-foreground/90">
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
                  <span className="font-sans text-base font-semibold text-foreground/90">
                    ({formatOvers(active.legalBalls)} ov)
                  </span>
                </span>
              </div>
            ) : null}
            <p className="text-sm font-semibold text-foreground">{match.statusNote}</p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">
            <div className="flex items-center gap-3 rounded-xl bg-background/45 px-3.5 py-2 text-xs text-foreground">
              <span className="tabular-stats">
                CRR <strong className="ml-1 font-score text-base">{crr}</strong>
              </span>
              {match.target && (
                <span className="border-l border-border/70 pl-3 tabular-stats">
                  Target <strong className="ml-1 font-score text-base">{match.target}</strong>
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
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        {match.currentOverBalls.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
            <span className="mr-1 text-xs font-medium text-foreground/85">Current over</span>
            {match.currentOverBalls.map((ball) => (
              <BallPill key={ball.seq} label={ball.label} eventType={ball.eventType} size="sm" />
            ))}
            <span className="ml-auto inline-flex items-center gap-1 text-xs text-foreground/80">
              <MapPin className="size-3.5" aria-hidden="true" />
              {match.venue}
            </span>
          </div>
        )}
      </article>
    );
  }

  return (
    <article className="flex h-full flex-col justify-between rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/50 hover:bg-surface-raised">
      <div>
        <div className="flex items-center justify-between gap-2">
          <Badge
            variant="outline"
            className="border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
          >
            {match.status === "completed" ? "Completed" : "Upcoming"}
          </Badge>
          <span className="text-xs text-text-subtle">{match.format}</span>
        </div>
        <p className="mt-2 text-xs font-medium text-text-subtle">{match.series}</p>

        <div className="mt-4 space-y-2.5">
          <div className="flex items-baseline justify-between">
            <span className="font-semibold text-foreground">{match.teamA.name}</span>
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
            <span className="font-semibold text-foreground">{match.teamB.name}</span>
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
          className="shrink-0 text-xs font-semibold text-accent hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          Details
        </Link>
      </div>
    </article>
  );
}
