"use client";

import * as React from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Badge } from "@/components/ui/badge";
import { BallPill } from "@/components/match/ball-pill";
import { IS_DEMO_MODE } from "@/lib/config";
import { formatOvers, formatRunRate } from "@/lib/formatters/cricket";
import type { MatchDetail } from "@/lib/mocks/types";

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

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          "[data-score-readout]",
          { y: 6, opacity: 0.85 },
          { y: 0, opacity: 1, duration: 0.28, ease: "power2.out", overwrite: "auto" },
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
      className="match-hero-gradient relative overflow-hidden rounded-2xl border border-primary/40 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="gap-1.5 border-transparent bg-danger-solid px-2.5 py-0.5 text-[11px] font-semibold text-white">
            <span className="size-1.5 rounded-full bg-white animate-live-dot" aria-hidden="true" />
            {match.status === "live"
              ? IS_DEMO_MODE
                ? "LIVE DEMO"
                : "LIVE"
              : match.status.toUpperCase()}
          </Badge>
          <span className="text-xs font-medium text-foreground/90">{match.series}</span>
        </div>
        <span className="text-xs font-medium text-foreground/80">
          {IS_DEMO_MODE ? `Sample fixture · ${match.venue}` : match.venue}
        </span>
      </div>

      <div className="mt-4 grid gap-5 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          {firstInnings && match.currentInnings === 2 && (
            <p className="text-sm font-medium text-foreground/80 tabular-stats">
              {firstInnings.teamCode} {firstInnings.runs}/{firstInnings.wickets} (
              {formatOvers(firstInnings.legalBalls)} ov)
            </p>
          )}

          <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="font-score text-2xl font-bold tracking-wide text-foreground sm:text-3xl">
              {activeInnings?.teamName ?? match.teamB.name}
            </span>
            <span
              data-score-readout
              className="font-score text-5xl leading-none font-extrabold tracking-tight text-foreground tabular-stats sm:text-6xl"
            >
              {runs}/{wickets}
            </span>
            <span className="text-base font-semibold text-foreground/90 tabular-stats sm:text-lg">
              ({formatOvers(legalBalls)} ov)
            </span>
          </div>

          <p className="mt-2.5 text-sm font-semibold text-foreground">{match.statusNote}</p>
        </div>

        <div className="flex flex-wrap gap-3 rounded-xl border border-white/10 bg-background/50 px-4 py-3 backdrop-blur-sm">
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">CRR</p>
            <p className="font-score text-2xl leading-tight font-bold text-foreground tabular-stats">
              {crr}
            </p>
          </div>
          {rrr && (
            <div className="border-l border-border/70 pl-3">
              <p className="text-[11px] font-medium text-muted-foreground">RRR</p>
              <p className="font-score text-2xl leading-tight font-bold text-accent tabular-stats">
                {rrr}
              </p>
            </div>
          )}
          {match.target && (
            <div className="border-l border-border/70 pl-3">
              <p className="text-[11px] font-medium text-muted-foreground">Target</p>
              <p className="font-score text-2xl leading-tight font-bold text-foreground tabular-stats">
                {match.target}
              </p>
            </div>
          )}
        </div>
      </div>

      {match.currentOverBalls.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
          <span className="mr-1 text-xs font-semibold text-foreground/90">This over</span>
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
