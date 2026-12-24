"use client";

import * as React from "react";
import Link from "next/link";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import {
  ArrowRight,
  ChevronRight,
  ClipboardList,
  MapPin,
  MessageSquare,
  Radio,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { BallPill } from "@/components/match/ball-pill";
import { MatchCard } from "@/components/match/match-card";
import { EmptyState, ErrorState, HeroSkeleton } from "@/components/states/view-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLeaderboard, useMatchBalls, useMatches } from "@/hooks/use-krikbuzz-queries";
import { useLiveMatch, type IncomingBallEvent } from "@/hooks/use-live-match";
import { buildMatchDetailFromApi } from "@/lib/api/mappers";
import type { ApiBallRecord } from "@/lib/api/types";
import { IS_DEMO_MODE } from "@/lib/config";
import {
  formatEconomy,
  formatOvers,
  formatRunRate,
  formatStrikeRate,
} from "@/lib/formatters/cricket";
import { SAMPLE_LEADERBOARD, SAMPLE_MATCHES } from "@/lib/mocks/fixtures";
import { cn } from "@/lib/utils";
import { useConnectionStatus } from "@/providers/app-providers";
import type { LeaderboardEntry, MatchDetail } from "@/lib/mocks/types";

gsap.registerPlugin(useGSAP);

function incomingToApiBall(ev: IncomingBallEvent): ApiBallRecord {
  return {
    id: `ws-${ev.matchId}-${ev.seq}`,
    matchId: ev.matchId,
    seq: ev.seq,
    inningsNumber: ev.innings,
    overNumber: ev.over,
    legalBallInOver: ev.ballInOver,
    isLegalDelivery: ev.isLegalDelivery,
    batterName: ev.batter,
    bowlerName: ev.bowler,
    runsBatter: ev.runsBatter,
    runsExtras: ev.runsExtras,
    totalRuns: ev.totalRuns,
    extraType:
      ev.extraType === "wide" ||
      ev.extraType === "no_ball" ||
      ev.extraType === "bye" ||
      ev.extraType === "leg_bye"
        ? ev.extraType
        : "none",
    isWicket: ev.isWicket,
    wicketType: ev.isWicket ? "out" : null,
    dismissedBatter: ev.isWicket ? ev.batter : null,
    commentary: ev.commentary,
    commentaryStatus: ev.commentary ? "ready" : "pending",
    createdAt: ev.timestamp,
  };
}

function TeamMonogram({ code, primary = false }: { code: string; primary?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-lg border font-score text-sm font-extrabold tracking-wide sm:size-11 sm:text-base",
        primary
          ? "border-primary/50 bg-primary/20 text-accent"
          : "border-border bg-surface-raised text-foreground",
      )}
    >
      {code.slice(0, 3).toUpperCase()}
    </span>
  );
}

const MATCH_LINKS = [
  { label: "Overview", suffix: "", icon: Radio },
  { label: "Scorecard", suffix: "/scorecard", icon: ClipboardList },
  { label: "Commentary", suffix: "/commentary", icon: MessageSquare },
  { label: "Predictions", suffix: "/predictions", icon: Target },
  { label: "Leaderboard", suffix: "/leaderboard", icon: Trophy },
  { label: "Fan Zone", suffix: "/fan-zone", icon: MessageSquare },
  { label: "Ask Match", suffix: "/ask", icon: Sparkles },
] as const;

export function HomeClient({ forceDemo = IS_DEMO_MODE }: { forceDemo?: boolean }) {
  const scopeRef = React.useRef<HTMLDivElement | null>(null);
  const { setPreviewStatus, setLastSeq } = useConnectionStatus();

  const [fixtureFilter, setFixtureFilter] = React.useState<
    "all" | "live" | "upcoming" | "completed" | "ODI" | "T20"
  >("all");
  const matchesQuery = useMatches();
  const rawMatches = React.useMemo(
    () => matchesQuery.data?.matches ?? [],
    [matchesQuery.data?.matches],
  );
  const featuredApi = rawMatches.find((m) => m.id === "demo") ?? rawMatches[0] ?? null;
  const featuredId = forceDemo ? "demo" : (featuredApi?.id ?? "demo");

  const ballsQuery = useMatchBalls(featuredId, 0);
  const leaderboardQuery = useLeaderboard(featuredId);

  const [wsBalls, setWsBalls] = React.useState<ApiBallRecord[]>([]);

  const handleBall = React.useCallback((ev: IncomingBallEvent) => {
    setWsBalls((prev) => {
      if (prev.some((b) => b.seq === ev.seq)) return prev;
      return [...prev, incomingToApiBall(ev)].sort((a, b) => a.seq - b.seq);
    });
  }, []);

  const mergedBalls = React.useMemo(() => {
    const base = ballsQuery.data?.balls ?? [];
    if (wsBalls.length === 0) return base;
    const seen = new Set(base.map((b) => b.seq));
    const extras = wsBalls.filter((b) => !seen.has(b.seq));
    return [...base, ...extras].sort((a, b) => a.seq - b.seq);
  }, [ballsQuery.data?.balls, wsBalls]);

  const latestSeq = mergedBalls.length > 0 ? (mergedBalls[mergedBalls.length - 1]?.seq ?? 0) : 0;

  const { status: wsStatus } = useLiveMatch({
    matchId: featuredId,
    initialSeq: latestSeq,
    enabled: !forceDemo && Boolean(featuredApi),
    onBall: handleBall,
  });

  React.useEffect(() => {
    if (forceDemo) {
      setPreviewStatus("preview");
      return;
    }
    if (matchesQuery.isError) {
      setPreviewStatus("error");
      return;
    }
    if (featuredApi) {
      setPreviewStatus(wsStatus);
      setLastSeq(latestSeq);
      return;
    }
    if (matchesQuery.isLoading) {
      setPreviewStatus("connecting");
    }
  }, [
    forceDemo,
    matchesQuery.isError,
    matchesQuery.isLoading,
    featuredApi,
    wsStatus,
    latestSeq,
    setPreviewStatus,
    setLastSeq,
  ]);

  const matches = React.useMemo<MatchDetail[]>(() => {
    if (forceDemo) return SAMPLE_MATCHES;
    return rawMatches.map((row) =>
      row.id === featuredId ? buildMatchDetailFromApi(row, mergedBalls) : buildMatchDetailFromApi(row, []),
    );
  }, [forceDemo, rawMatches, featuredId, mergedBalls]);

  const featuredMatch = matches.find((m) => m.id === featuredId) ?? matches[0];
  const otherMatches = matches.filter((m) => m.id !== featuredMatch?.id);

  const activeInnings = featuredMatch?.innings.find(
    (i) => i.number === featuredMatch.currentInnings,
  );
  const firstInnings = featuredMatch?.innings.find((i) => i.number === 1);

  const runs = activeInnings?.runs ?? 0;
  const wickets = activeInnings?.wickets ?? 0;
  const legalBalls = activeInnings?.legalBalls ?? 0;
  const crr = formatRunRate(runs, legalBalls);
  const remainingBalls = Math.max(0, 120 - legalBalls);
  const runsNeeded = featuredMatch?.target ? Math.max(0, featuredMatch.target - runs) : null;
  const rrr = runsNeeded !== null ? formatRunRate(runsNeeded, remainingBalls) : null;
  const totalExtras = activeInnings
    ? activeInnings.extras.wides +
      activeInnings.extras.noBalls +
      activeInnings.extras.byes +
      activeInnings.extras.legByes
    : 0;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          "[data-home-score]",
          { y: 5, opacity: 0.8 },
          { y: 0, opacity: 1, duration: 0.26, ease: "power2.out", overwrite: "auto" },
        );
      });
      return () => mm.revert();
    },
    { scope: scopeRef, dependencies: [runs, wickets, legalBalls] },
  );

  if (!forceDemo && matchesQuery.isLoading) {
    return (
      <div className="space-y-4">
        <HeroSkeleton />
      </div>
    );
  }

  if (!forceDemo && matchesQuery.isError) {
    return (
      <ErrorState
        title="Unable to load matches"
        description="Could not reach GET /api/matches on the Krikbuzz API server."
        hints={[
          "Ensure PostgreSQL is running and DATABASE_URL is configured in the root .env file.",
          "Start PostgreSQL, API, and frontend together with `pnpm dev` from the repository root.",
          "Run `pnpm dev:ready` to verify /api/health, /api/matches, and demo ball history.",
        ]}
        onRetry={() => void matchesQuery.refetch()}
      />
    );
  }

  if (!featuredMatch) {
    return (
      <EmptyState
        title="No matches available"
        description="No live or scheduled matches were returned by the server yet."
      />
    );
  }

  const isBattingTeamA = activeInnings?.teamCode === featuredMatch.teamA.shortCode;
  const activeBatters = activeInnings?.batting.slice(0, 4) ?? [];
  const activeBowler =
    activeInnings?.bowling.find((b) => b.isCurrent) ?? activeInnings?.bowling[0] ?? null;
  const latestCommentary = featuredMatch.recentBalls.slice(0, 5);
  const leaderboardRows: LeaderboardEntry[] = forceDemo
    ? SAMPLE_LEADERBOARD.slice(0, 3)
    : (leaderboardQuery.data?.leaderboard ?? []).slice(0, 3).map((r) => ({ ...r, rankDelta: 0 }));

  const overRuns = featuredMatch.currentOverBalls.reduce((sum, b) => sum + b.runs, 0);

  return (
    <div ref={scopeRef} className="space-y-5">
      {/* Compact Broadcast Ticker Strip */}
      <div
        aria-label="Live match status strip"
        className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 text-xs"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge className="gap-1.5 rounded-sm border-transparent bg-danger-solid px-2 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">
            <span className="size-1.5 rounded-full bg-white animate-live-dot" aria-hidden="true" />
            {featuredMatch.status === "completed"
              ? "FINAL"
              : forceDemo
                ? "DEMO"
                : "LIVE"}
          </Badge>
          <span className="font-semibold text-foreground">{featuredMatch.series}</span>
          <span className="hidden text-text-subtle sm:inline">·</span>
          <span className="hidden items-center gap-1 text-muted-foreground sm:inline-flex">
            <MapPin className="size-3" aria-hidden="true" />
            {featuredMatch.venue}
          </span>
        </div>
        <span className="text-muted-foreground tabular-stats">
          {forceDemo ? "Preview fixtures" : latestSeq > 0 ? `Synced seq #${latestSeq}` : "Awaiting deliveries"}
        </span>
      </div>

      {/* Main Editorial Broadcast Grid */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* Left Main Column */}
        <div className="min-w-0 space-y-5">
          {/* Featured Live Scoreboard (Structured Broadcast Panel — NOT a giant blue slab) */}
          <section
            aria-labelledby="featured-heading"
            className="overflow-hidden rounded-xl border border-border border-l-4 border-l-primary bg-card"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-raised/60 px-4 py-2.5 sm:px-5">
              <div className="flex items-center gap-2">
                <h1
                  id="featured-heading"
                  className="text-xs font-bold tracking-wider text-accent uppercase"
                >
                  Featured Live Match
                </h1>
                <span className="text-xs text-text-subtle">
                  {featuredMatch.format} · Innings {featuredMatch.currentInnings}
                </span>
              </div>
              <span className="text-xs text-muted-foreground">{featuredMatch.tossSummary}</span>
            </div>

            <div className="px-4 py-5 sm:px-5">
              {/* Two-row crisp broadcast scoreboard */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <TeamMonogram code={featuredMatch.teamA.shortCode} primary={isBattingTeamA} />
                    <div>
                      <p className="font-score text-2xl font-bold tracking-wide text-foreground sm:text-3xl">
                        {featuredMatch.teamA.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {isBattingTeamA ? "Batting" : "Bowling"}
                      </p>
                    </div>
                  </div>
                  <div className="text-right tabular-stats">
                    {firstInnings ? (
                      <div className="flex items-baseline gap-2.5">
                        <span
                          data-home-score={isBattingTeamA ? "" : undefined}
                          className={cn(
                            "font-score leading-none font-extrabold",
                            isBattingTeamA
                              ? "text-4xl text-foreground sm:text-5xl"
                              : "text-3xl text-muted-foreground",
                          )}
                        >
                          {firstInnings.runs}/{firstInnings.wickets}
                        </span>
                        <span className="text-sm font-medium text-muted-foreground">
                          ({formatOvers(firstInnings.legalBalls)} ov)
                        </span>
                      </div>
                    ) : (
                      <span className="text-sm text-text-subtle">Yet to bat</span>
                    )}
                  </div>
                </div>

                <div className="border-t border-border/60" />

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <TeamMonogram code={featuredMatch.teamB.shortCode} primary={!isBattingTeamA} />
                    <div>
                      <p className="font-score text-2xl font-bold tracking-wide text-foreground sm:text-3xl">
                        {featuredMatch.teamB.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {!isBattingTeamA ? "Batting" : "Bowling"}
                      </p>
                    </div>
                  </div>
                  <div className="text-right tabular-stats">
                    {featuredMatch.currentInnings === 2 && activeInnings ? (
                      <div className="flex items-baseline gap-2.5">
                        <span
                          data-home-score=""
                          className="font-score text-4xl leading-none font-extrabold text-foreground sm:text-5xl"
                        >
                          {activeInnings.runs}/{activeInnings.wickets}
                        </span>
                        <span className="text-sm font-medium text-muted-foreground">
                          ({formatOvers(activeInnings.legalBalls)} ov)
                        </span>
                      </div>
                    ) : (
                      <span className="text-sm font-medium text-text-subtle">
                        {featuredMatch.target ? `Target ${featuredMatch.target}` : "Yet to bat"}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Match Situation + Metric Bar */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border/80 bg-background/60 px-4 py-3">
                <p className="text-sm font-semibold text-foreground">{featuredMatch.statusNote}</p>
                <div className="flex flex-wrap items-center gap-4 text-xs tabular-stats">
                  <div>
                    <span className="text-text-subtle">CRR </span>
                    <strong className="font-score text-lg text-foreground">{crr}</strong>
                  </div>
                  {rrr && (
                    <div className="border-l border-border pl-4">
                      <span className="text-text-subtle">RRR </span>
                      <strong className="font-score text-lg text-accent">{rrr}</strong>
                    </div>
                  )}
                  <div className="border-l border-border pl-4">
                    <span className="text-text-subtle">Extras </span>
                    <strong className="font-score text-lg text-foreground">{totalExtras}</strong>
                  </div>
                  {featuredMatch.target && (
                    <div className="border-l border-border pl-4">
                      <span className="text-text-subtle">Target </span>
                      <strong className="font-score text-lg text-foreground">
                        {featuredMatch.target}
                      </strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Current-Over Broadcast Ribbon */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-score text-xs font-bold tracking-wider text-muted-foreground uppercase">
                    This over
                  </span>
                  {featuredMatch.currentOverBalls.length > 0 ? (
                    <>
                      {featuredMatch.currentOverBalls.map((ball) => (
                        <BallPill
                          key={ball.seq}
                          label={ball.label}
                          eventType={ball.eventType}
                          size="sm"
                        />
                      ))}
                      <span className="ml-1 rounded bg-surface-raised px-2 py-0.5 text-[11px] font-semibold text-muted-foreground tabular-stats">
                        {overRuns} run{overRuns === 1 ? "" : "s"}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-text-subtle">Waiting for next delivery…</span>
                  )}
                </div>

                <Button
                  asChild
                  size="sm"
                  className="min-h-[38px] bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  <Link href={`/matches/${featuredMatch.id}`}>
                    Open Match Centre
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>

            {/* Integrated Horizontal Match Navigation Strip (Replaces generic 4-card grid!) */}
            <nav
              aria-label="Match sections"
              className="no-scrollbar flex items-center gap-1 overflow-x-auto border-t border-border bg-surface-raised/40 px-3 py-1.5"
            >
              {MATCH_LINKS.map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.label}
                    href={`/matches/${featuredMatch.id}${link.suffix}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Icon className="size-3.5 text-accent" aria-hidden="true" />
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </section>

          {/* At the Crease & Active Bowler (Real derived data from PostgreSQL deliveries) */}
          <section
            aria-label="Current batters and bowler"
            className="grid gap-4 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
          >
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border bg-surface-raised/50 px-4 py-2.5">
                <h2 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                  Batters
                </h2>
                <Link
                  href={`/matches/${featuredMatch.id}/scorecard`}
                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-accent hover:underline"
                >
                  Full scorecard
                  <ChevronRight className="size-3" aria-hidden="true" />
                </Link>
              </div>
              {activeBatters.length > 0 ? (
                <div className="divide-y divide-border/70">
                  {activeBatters.map((batter) => (
                    <div
                      key={batter.id}
                      className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {batter.name}
                          {batter.onStrike && (
                            <span className="ml-1.5 text-accent" aria-label="On strike">
                              *
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-text-subtle tabular-stats">
                          {batter.fours}×4 · {batter.sixes}×6 · SR{" "}
                          {formatStrikeRate(batter.runs, batter.balls)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right tabular-stats">
                        <span className="font-score text-xl font-bold text-foreground">
                          {batter.runs}
                        </span>
                        <span className="ml-1 text-xs text-muted-foreground">({batter.balls})</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="px-4 py-6 text-xs text-text-subtle">
                  Batting figures populate once the first ball is bowled.
                </p>
              )}
            </div>

            <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border bg-surface-raised/50 px-4 py-2.5">
                <h2 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                  Current Bowler
                </h2>
                <span className="text-[11px] text-text-subtle">Live spell</span>
              </div>
              {activeBowler ? (
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="font-score text-2xl font-bold text-foreground">
                      {activeBowler.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Active bowler · Innings {featuredMatch.currentInnings}
                    </p>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-background/60 p-3 text-center tabular-stats">
                    <div>
                      <p className="text-[10px] text-text-subtle uppercase">Overs</p>
                      <p className="font-score text-xl font-bold text-foreground">
                        {formatOvers(activeBowler.legalBalls)}
                      </p>
                    </div>
                    <div className="border-x border-border">
                      <p className="text-[10px] text-text-subtle uppercase">Wkts/Runs</p>
                      <p className="font-score text-xl font-bold text-foreground">
                        {activeBowler.wickets}/{activeBowler.runs}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-text-subtle uppercase">Econ</p>
                      <p className="font-score text-xl font-bold text-accent">
                        {formatEconomy(activeBowler.runs, activeBowler.legalBalls)}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="px-4 py-6 text-xs text-text-subtle">
                  Bowling figures appear once deliveries are recorded.
                </p>
              )}
            </div>
          </section>

          {otherMatches.length > 0 && (
            <section aria-labelledby="matches-heading" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="matches-heading"
                  className="font-score text-xl font-bold tracking-wide text-foreground"
                >
                  Real Cricket Fixtures ({otherMatches.length})
                </h2>
                <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter fixtures">
                  {(["all", "live", "upcoming", "completed", "ODI", "T20"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFixtureFilter(f)}
                      className={cn(
                        "rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors",
                        fixtureFilter === f
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-surface-raised text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {otherMatches
                  .filter((m) => {
                    if (fixtureFilter === "all") return true;
                    if (fixtureFilter === "ODI" || fixtureFilter === "T20") {
                      return m.format.toUpperCase() === fixtureFilter;
                    }
                    return m.status === fixtureFilter;
                  })
                  .slice(0, 12)
                  .map((match) => (
                    <MatchCard key={match.id} match={match} />
                  ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Editorial Rail — Live Commentary & Standings */}
        <aside className="space-y-5" aria-label="Live match pulse">
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border bg-surface-raised/60 px-4 py-2.5">
              <h2 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-foreground uppercase">
                <Radio className="size-3.5 text-danger" aria-hidden="true" />
                Latest Balls
              </h2>
              <Link
                href={`/matches/${featuredMatch.id}/commentary`}
                className="text-[11px] font-semibold text-accent hover:underline"
              >
                Full feed
              </Link>
            </div>
            {latestCommentary.length > 0 ? (
              <ol className="divide-y divide-border/70">
                {latestCommentary.map((ball) => (
                  <li key={ball.seq} className="flex items-start gap-3 px-4 py-3">
                    <div className="flex w-9 shrink-0 flex-col items-center gap-1 pt-0.5">
                      <span className="text-[10px] font-semibold text-text-subtle tabular-stats">
                        {ball.overLabel}
                      </span>
                      <BallPill label={ball.label} eventType={ball.eventType} size="sm" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-foreground">
                        {ball.bowler} to {ball.batter}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {ball.commentary}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="px-4 py-6 text-xs text-text-subtle">
                Waiting for ball-by-ball commentary…
              </p>
            )}
          </div>

          {/* Real Standings & Prediction CTA */}
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border bg-surface-raised/60 px-4 py-2.5">
              <h2 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-foreground uppercase">
                <Trophy className="size-3.5 text-warning" aria-hidden="true" />
                Standings
              </h2>
              <Link
                href={`/matches/${featuredMatch.id}/leaderboard`}
                className="text-[11px] font-semibold text-accent hover:underline"
              >
                Leaderboard
              </Link>
            </div>
            <div className="p-4">
              {leaderboardRows.length > 0 ? (
                <ul className="space-y-2.5">
                  {leaderboardRows.map((row) => (
                    <li
                      key={row.userId}
                      className="flex items-center justify-between text-xs tabular-stats"
                    >
                      <span className="flex items-center gap-2 font-medium text-foreground">
                        <span className="w-5 font-score text-sm font-bold text-text-subtle">
                          #{row.rank}
                        </span>
                        {row.name}
                      </span>
                      <span className="font-score text-base font-bold text-foreground">
                        {row.points} pts
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  No settled predictions yet. Predict the next over&apos;s run bucket to take the
                  #1 spot.
                </p>
              )}

              <div className="mt-4 flex gap-2 border-t border-border pt-3">
                <Button
                  asChild
                  size="sm"
                  className="flex-1 bg-primary text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  <Link href={`/matches/${featuredMatch.id}/predictions`}>
                    <Target className="size-3.5" aria-hidden="true" />
                    Predict Over
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="flex-1 text-xs">
                  <Link href={`/matches/${featuredMatch.id}/ask`}>
                    <Sparkles className="size-3.5 text-accent" aria-hidden="true" />
                    Ask Match
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
