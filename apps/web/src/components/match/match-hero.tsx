"use client";

import * as React from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { AppIcon } from "@/components/icons";
import { BallPill } from "@/components/match/ball-pill";
import { TeamIdentity } from "@/components/match/team-identity";
import { IS_DEMO_MODE } from "@/lib/config";
import { formatOvers, formatRunRate } from "@/lib/formatters/cricket";
import type { MatchDetail } from "@/lib/mocks/types";
import { cn } from "@/lib/utils";

gsap.registerPlugin(useGSAP);

interface MatchHeroProps {
  match: MatchDetail;
  heroRef?: React.RefObject<HTMLElement | null>;
}

export function MatchHero({ match, heroRef }: MatchHeroProps) {
  const localRef = React.useRef<HTMLElement | null>(null);
  const sectionRef = heroRef ?? localRef;
  const activeInnings = match.innings.find((i) => i.number === match.currentInnings);
  const firstInnings = match.innings.find((i) => i.number === 1);

  const runs = activeInnings?.runs ?? 0;
  const wickets = activeInnings?.wickets ?? 0;
  const legalBalls = activeInnings?.legalBalls ?? 0;
  const remainingBalls = Math.max(0, 120 - legalBalls);
  const runsNeeded = match.target ? Math.max(0, match.target - runs) : null;
  const crr = formatRunRate(runs, legalBalls);
  const rrr = runsNeeded !== null ? formatRunRate(runsNeeded, remainingBalls) : null;
  const isLive = match.status === "live" || match.status === "innings_break";

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          "[data-score-readout]",
          { y: 6, opacity: 0.85 },
          { y: 0, opacity: 1, duration: 0.25, ease: "power2.out", overwrite: "auto" },
        );
      });
      return () => mm.revert();
    },
    { scope: sectionRef, dependencies: [runs, wickets, legalBalls] },
  );

  return (
    <section
      ref={sectionRef}
      aria-label="Live match scoreboard"
      className="relative overflow-hidden rounded-lg border border-border bg-card p-5 sm:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase",
              isLive
                ? "border-danger/35 bg-danger-surface text-danger"
                : "border-border bg-surface-secondary text-secondary-foreground",
            )}
          >
            {isLive && (
              <span className="size-1.5 rounded-full bg-danger animate-live-dot" aria-hidden="true" />
            )}
            {match.status === "live"
              ? IS_DEMO_MODE
                ? "Live Demo"
                : "Live"
              : match.status.replace("_", " ")}
          </span>
          <span className="text-xs font-medium text-secondary-foreground">{match.series}</span>
          <span className="text-xs text-muted-foreground">{match.format}</span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <AppIcon name="map_pin" size={13} />
          {IS_DEMO_MODE ? `Sample fixture · ${match.venue}` : match.venue}
        </span>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          {firstInnings && match.currentInnings === 2 && (
            <p className="text-sm font-medium text-secondary-foreground tabular-stats">
              {firstInnings.teamCode} {firstInnings.runs}/{firstInnings.wickets} (
              {formatOvers(firstInnings.legalBalls)} ov)
            </p>
          )}

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <TeamIdentity
              name={activeInnings?.teamName ?? match.teamB.name}
              code={activeInnings?.teamCode ?? match.teamB.shortCode}
              size="large"
            />
            <h1 className="font-score text-2xl font-bold tracking-wide text-foreground sm:text-3xl">
              {activeInnings?.teamName ?? match.teamB.name}
            </h1>
            <span
              data-score-readout
              className="font-score text-5xl leading-none font-extrabold tracking-tight text-foreground tabular-stats sm:text-6xl"
            >
              {runs}/{wickets}
            </span>
            <span className="text-base font-medium text-muted-foreground tabular-stats sm:text-lg">
              ({formatOvers(legalBalls)} ov)
            </span>
          </div>

          <p className="mt-3 text-sm font-medium text-secondary-foreground">{match.statusNote}</p>
        </div>

        <div className="flex flex-wrap gap-4 rounded-md border border-border bg-surface-secondary px-4 py-3">
          <div>
            <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              CRR
            </p>
            <p className="font-score text-2xl leading-tight font-bold text-foreground tabular-stats">
              {crr}
            </p>
          </div>
          {rrr && (
            <div className="border-l border-border pl-4">
              <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                RRR
              </p>
              <p className="font-score text-2xl leading-tight font-bold text-foreground tabular-stats">
                {rrr}
              </p>
            </div>
          )}
          {match.target && (
            <div className="border-l border-border pl-4">
              <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Target
              </p>
              <p className="font-score text-2xl leading-tight font-bold text-foreground tabular-stats">
                {match.target}
              </p>
            </div>
          )}
        </div>
      </div>

      {match.currentOverBalls.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <span className="mr-1 text-xs font-medium text-muted-foreground">This over</span>
          {match.currentOverBalls.map((ball) => (
            <BallPill
              key={ball.seq}
              label={ball.label}
              eventType={ball.eventType}
              description={`${ball.overLabel}: ${ball.label} (${ball.batter})`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
