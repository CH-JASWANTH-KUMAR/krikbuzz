"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { FromTheBoundary } from "@/components/editorial/from-the-boundary";
import { AppIcon, CricketIcon, DecorativeIcon } from "@/components/icons";
import { LiveScoreTicker } from "@/components/match/live-ticker";
import { MatchCard } from "@/components/match/match-card";
import {
  ProviderMatchCard,
  formatScoreValues,
  formatShortSync,
  matchTeamScore,
} from "@/components/match/provider-match-card";
import { EmptyState, ErrorState, HeroSkeleton } from "@/components/states/view-states";
import { Button } from "@/components/ui/button";
import { useMatches } from "@/hooks/use-krikbuzz-queries";
import type { ApiMatchRecord } from "@/lib/api/types";
import { IS_DEMO_MODE } from "@/lib/config";
import { SAMPLE_MATCHES } from "@/lib/mocks/fixtures";
import { useConnectionStatus } from "@/providers/app-providers";

function FeaturedMatchBanner({ match }: { match: ApiMatchRecord }) {
  const isLive = match.status === "live" || match.status === "innings_break";
  const scores = match.scores ?? [];
  const teamAScore = matchTeamScore(scores, match.teamAName, match.teamBName);
  const teamBScore = matchTeamScore(scores, match.teamBName, match.teamAName);
  const fallbackA = teamAScore ?? (!teamBScore && scores[0] ? scores[0] : null);
  const fallbackB = teamBScore ?? (scores.length >= 2 ? scores[1]! : null);
  const scoreA = fallbackA ? formatScoreValues(fallbackA) : null;
  const scoreB = fallbackB ? formatScoreValues(fallbackB) : null;
  const syncLabel = formatShortSync(match.lastSyncedAt);

  return (
    <article className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="grid lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col justify-between p-4 sm:p-8">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-danger/35 bg-danger-surface px-2 py-0.5 text-[10px] font-semibold tracking-wider text-danger uppercase">
                {isLive && (
                  <span className="size-1.5 rounded-full bg-danger animate-live-dot" aria-hidden="true" />
                )}
                {isLive ? "Live" : match.status}
              </span>
              <span className="font-medium text-secondary-foreground">{match.series}</span>
              <span className="text-muted-foreground">{match.format}</span>
            </div>

            <div className="mt-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2 border-b border-border pb-4 sm:gap-4">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-sm border border-border bg-surface-secondary font-score text-xs font-bold text-foreground sm:size-9 sm:text-sm">
                    {match.teamACode.slice(0, 3)}
                  </span>
                  <span className="truncate font-score text-lg font-bold tracking-wide text-foreground sm:text-3xl">
                    {match.teamAName}
                  </span>
                </div>
                {scoreA ? (
                  <div className="shrink-0 text-right tabular-stats">
                    <span className="font-score text-2xl font-extrabold text-foreground sm:text-4xl">
                      {scoreA.total}
                    </span>
                    {scoreA.overs && (
                      <span className="ml-1.5 text-[11px] text-muted-foreground sm:ml-2 sm:text-xs">
                        ({scoreA.overs})
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="shrink-0 text-[11px] text-muted-foreground sm:text-xs">
                    Score pending
                  </span>
                )}
              </div>

              <div className="flex items-baseline justify-between gap-2 sm:gap-4">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-sm border border-border bg-surface-secondary font-score text-xs font-bold text-foreground sm:size-9 sm:text-sm">
                    {match.teamBCode.slice(0, 3)}
                  </span>
                  <span className="truncate font-score text-lg font-bold tracking-wide text-foreground sm:text-3xl">
                    {match.teamBName}
                  </span>
                </div>
                {scoreB ? (
                  <div className="shrink-0 text-right tabular-stats">
                    <span className="font-score text-2xl font-extrabold text-foreground sm:text-4xl">
                      {scoreB.total}
                    </span>
                    {scoreB.overs && (
                      <span className="ml-1.5 text-[11px] text-muted-foreground sm:ml-2 sm:text-xs">
                        ({scoreB.overs})
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="shrink-0 text-[11px] text-muted-foreground sm:text-xs">
                    {scores.length > 0 ? "Yet to bat" : "Score pending"}
                  </span>
                )}
              </div>
            </div>

            <p className="mt-5 text-sm font-medium text-secondary-foreground">
              {match.statusText || match.tossSummary || "Live score feed synced from provider."}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <AppIcon name="map_pin" size={13} />
                {match.venue}
              </span>
              {syncLabel && (
                <span className="inline-flex items-center gap-1.5 tabular-stats">
                  <AppIcon name="clock" size={13} />
                  Updated {syncLabel}
                </span>
              )}
            </div>

            <Button asChild size="sm" className="bg-primary text-primary-foreground hover:bg-primary-hover">
              <Link href={`/matches/${match.id}`}>
                Open Match Centre
                <AppIcon name="arrow_right" size={14} />
              </Link>
            </Button>
          </div>
        </div>

        <div className="relative hidden min-h-[260px] border-l border-border bg-surface-secondary lg:block">
          <Image
            src="/media/cricket/stadium-floodlights.webp"
            alt="Floodlit cricket stadium at night"
            fill
            sizes="(min-width: 1024px) 42vw, 100vw"
            className="object-cover grayscale-[40%] contrast-[1.06]"
            priority
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-5">
            <p className="text-[11px] font-medium tracking-wider text-white/85 uppercase">
              Cricket Broadcast
            </p>
            <p className="mt-0.5 text-xs text-white/70">
              Illustrative stadium photograph. Live scores synced from CricketData.org.
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}

export function HomeClient({ forceDemo = IS_DEMO_MODE }: { forceDemo?: boolean }) {
  const { setPreviewStatus } = useConnectionStatus();
  const matchesQuery = useMatches();

  const rawMatches = React.useMemo(
    () => matchesQuery.data?.matches ?? [],
    [matchesQuery.data?.matches],
  );

  const providerMatches = React.useMemo(
    () => rawMatches.filter((m) => m.source === "provider_live"),
    [rawMatches],
  );

  React.useEffect(() => {
    if (forceDemo) {
      setPreviewStatus("preview");
      return;
    }
    if (matchesQuery.isError) {
      setPreviewStatus("error");
      return;
    }
    if (matchesQuery.isSuccess) {
      const hasLive = providerMatches.some((m) => m.status === "live" || m.status === "innings_break");
      setPreviewStatus(hasLive ? "live" : "syncing");
      return;
    }
    if (matchesQuery.isLoading) {
      setPreviewStatus("connecting");
    }
  }, [
    forceDemo,
    matchesQuery.isError,
    matchesQuery.isSuccess,
    matchesQuery.isLoading,
    providerMatches,
    setPreviewStatus,
  ]);

  // Explicit demo preview mode (ONLY when NEXT_PUBLIC_DEMO_MODE=true or unit test passes forceDemo)
  if (forceDemo) {
    const featured = SAMPLE_MATCHES[0]!;
    return (
      <div className="space-y-8">
        <section aria-labelledby="featured-heading">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h1
              id="featured-heading"
              className="font-score text-3xl font-bold tracking-wide text-foreground sm:text-4xl"
            >
              Featured Live Match
            </h1>
            <span className="text-xs text-muted-foreground">Demo preview fixtures</span>
          </div>
          <MatchCard match={featured} featured />
        </section>
      </div>
    );
  }

  if (matchesQuery.isLoading) {
    return (
      <div className="space-y-6">
        <HeroSkeleton />
      </div>
    );
  }

  if (matchesQuery.isError) {
    return (
      <ErrorState
        title="Unable to load cricket matches"
        description="Could not reach GET /api/matches on the Krikbuzz API server."
        hints={[
          "Run `pnpm dev` from the repository root so PostgreSQL, Express, and Next.js start together.",
          "Check `pnpm dev:ready` to verify API health and database connectivity.",
        ]}
        onRetry={() => void matchesQuery.refetch()}
      />
    );
  }

  const isLiveStatus = (s: ApiMatchRecord["status"]) => s === "live" || s === "innings_break";
  const liveMatches = providerMatches.filter((m) => isLiveStatus(m.status));
  const upcomingMatches = providerMatches.filter((m) => m.status === "upcoming");
  const completedMatches = providerMatches.filter((m) => m.status === "completed");
  const featuredLive = liveMatches[0] ?? null;

  const competitionMap = new Map<string, number>();
  for (const m of providerMatches) {
    competitionMap.set(m.series, (competitionMap.get(m.series) ?? 0) + 1);
  }
  const competitions = [...competitionMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const latestSyncIso =
    matchesQuery.data?.lastSyncedAt ??
    providerMatches.find((m) => m.lastSyncedAt)?.lastSyncedAt ??
    null;
  const latestSyncLabel = formatShortSync(latestSyncIso);

  return (
    <div className="min-w-0 space-y-10 sm:space-y-12">
      {/* A. Editorial Header */}
      <section aria-labelledby="home-hero-heading" className="space-y-5">
        <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1
              id="home-hero-heading"
              className="font-score text-3xl font-bold tracking-wide text-foreground sm:text-4xl"
            >
              Live Cricket
            </h1>
            <p className="mt-1 text-sm text-secondary-foreground">
              Real-time scores, fixtures, and match centre coverage.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-surface-secondary px-2.5 py-1 text-secondary-foreground">
              <AppIcon name="shield_check" size={13} />
              CricketData.org feed
            </span>
            {latestSyncLabel && (
              <span className="inline-flex items-center gap-1.5 tabular-stats">
                <AppIcon name="clock" size={13} />
                Synced {latestSyncLabel}
              </span>
            )}
          </div>
        </div>

        {/* Live Score Ticker (real synced live matches only) */}
        {liveMatches.length > 0 && <LiveScoreTicker matches={liveMatches} />}

        {/* B. Featured Match */}
        {featuredLive ? (
          <FeaturedMatchBanner match={featuredLive} />
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            <div className="grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <div className="flex flex-col justify-between p-6 sm:p-8">
                <div className="space-y-2.5">
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-secondary-foreground">
                    <CricketIcon name="live_match" size={14} />
                    Live provider feed
                  </div>
                  <h2 className="font-score text-2xl font-bold tracking-wide text-foreground sm:text-3xl">
                    No live matches in progress
                  </h2>
                  <p className="max-w-lg text-sm leading-relaxed text-secondary-foreground">
                    {providerMatches.length > 0
                      ? `Showing ${providerMatches.length} synced upcoming and completed fixtures below.`
                      : "Connect a valid CRICKET_API_KEY and sync to discover live and upcoming fixtures."}
                  </p>
                </div>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Button asChild size="sm" className="bg-primary text-primary-foreground hover:bg-primary-hover">
                    <Link href="/matches">
                      Browse all matches
                      <AppIcon name="arrow_right" size={14} />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/matches/demo">Open Demo Centre</Link>
                  </Button>
                </div>
              </div>
              <div className="relative hidden min-h-[220px] border-l border-border bg-surface-secondary lg:block">
                <Image
                  src="/media/cricket/stadium-floodlights.webp"
                  alt="Floodlit cricket stadium at night"
                  fill
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-cover grayscale-[40%] contrast-[1.06]"
                  priority
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-4">
                  <p className="text-[11px] font-medium text-white/80">
                    Illustrative stadium photograph
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* C. Live Matches */}
      {liveMatches.length > 0 && (
        <section aria-labelledby="live-grid-heading" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="live-grid-heading"
              className="font-score text-2xl font-bold tracking-wide text-foreground"
            >
              Live Matches
            </h2>
            <Link
              href="/matches?status=live"
              className="inline-flex items-center gap-1 text-xs font-semibold text-secondary-foreground hover:text-foreground"
            >
              View all ({liveMatches.length})
              <AppIcon name="chevron_right" size={13} />
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {liveMatches.slice(0, 6).map((m) => (
              <ProviderMatchCard key={m.id} match={m} />
            ))}
          </div>
        </section>
      )}

      {/* D. Upcoming Fixtures */}
      {upcomingMatches.length > 0 && (
        <section aria-labelledby="upcoming-heading" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="upcoming-heading"
              className="font-score text-2xl font-bold tracking-wide text-foreground"
            >
              Upcoming Fixtures
            </h2>
            <Link
              href="/matches?status=upcoming"
              className="inline-flex items-center gap-1 text-xs font-semibold text-secondary-foreground hover:text-foreground"
            >
              View all ({upcomingMatches.length})
              <AppIcon name="chevron_right" size={13} />
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {upcomingMatches.slice(0, 6).map((m) => (
              <ProviderMatchCard key={m.id} match={m} />
            ))}
          </div>
        </section>
      )}

      {/* E. Recent Results */}
      {completedMatches.length > 0 && (
        <section aria-labelledby="recent-heading" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="recent-heading"
              className="font-score text-2xl font-bold tracking-wide text-foreground"
            >
              Recent Results
            </h2>
            <Link
              href="/matches?status=completed"
              className="inline-flex items-center gap-1 text-xs font-semibold text-secondary-foreground hover:text-foreground"
            >
              View all ({completedMatches.length})
              <AppIcon name="chevron_right" size={13} />
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {completedMatches.slice(0, 6).map((m) => (
              <ProviderMatchCard key={m.id} match={m} />
            ))}
          </div>
        </section>
      )}

      {providerMatches.length === 0 && (
        <EmptyState
          title="No provider fixtures synced yet"
          description="Live, upcoming, and completed matches will appear here once synced from CricketData.org."
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/matches/demo">Explore Demo Match Centre</Link>
            </Button>
          }
        />
      )}

      {/* F. Competition Spotlight */}
      {competitions.length > 0 && (
        <section aria-labelledby="competitions-heading" className="space-y-4">
          <h2
            id="competitions-heading"
            className="font-score text-2xl font-bold tracking-wide text-foreground"
          >
            Competition Spotlight
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {competitions.map(([series, count]) => (
              <Link
                key={series}
                href={`/matches?q=${encodeURIComponent(series)}`}
                className="group relative flex min-h-[112px] flex-col justify-between overflow-hidden rounded-lg border border-border bg-card p-5 transition-colors hover:bg-surface-secondary"
              >
                <Image
                  src="/images/cricket/competitions/series-backdrop.svg"
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 33vw, 100vw"
                  className="pointer-events-none object-cover opacity-10 invert transition-opacity group-hover:opacity-20 dark:opacity-35 dark:invert-0 dark:group-hover:opacity-50"
                  aria-hidden="true"
                />
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <CricketIcon name="trophy" size={18} className="text-secondary-foreground" />
                  <span className="text-xs font-medium text-muted-foreground tabular-stats">
                    {count} {count === 1 ? "match" : "matches"}
                  </span>
                </div>
                <div className="relative z-10 mt-4 flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-foreground">{series}</span>
                  <AppIcon name="arrow_right" size={14} className="shrink-0 text-muted-foreground" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* G. From the Boundary Curated Videos */}
      <FromTheBoundary />

      {/* H. Cricket Media & Demo Simulator Callout */}
      <section aria-labelledby="media-heading" className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="relative overflow-hidden rounded-lg border border-border bg-card">
          <div className="grid sm:grid-cols-[200px_minmax(0,1fr)]">
            <div className="relative min-h-[160px] border-b border-border bg-surface-secondary sm:border-r sm:border-b-0">
              <Image
                src="/media/cricket/bat-and-ball.webp"
                alt="Wooden cricket bat and red leather ball on green turf"
                fill
                sizes="(min-width: 640px) 200px, 100vw"
                className="object-cover grayscale-[45%]"
                loading="lazy"
              />
            </div>
            <div className="flex flex-col justify-between p-5 sm:p-6">
              <div>
                <h2
                  id="media-heading"
                  className="font-score text-xl font-bold tracking-wide text-foreground"
                >
                  Interactive Match Centre
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-secondary-foreground">
                  Follow full ball-by-ball commentary, live scorecard breakdowns, next-over
                  predictions, and grounded Ask Match AI inside the dedicated Match Centre.
                </p>
              </div>
              <div className="mt-4">
                <Link
                  href="/matches"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground hover:opacity-80"
                >
                  Browse full schedule
                  <AppIcon name="arrow_right" size={13} />
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-lg border border-border bg-surface-secondary p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <DecorativeIcon name="flash" size={44} className="opacity-90" />
            <div>
              <h3 className="font-score text-xl font-bold tracking-wide text-foreground">
                Challenge Demo Centre
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-secondary-foreground">
                Separated from real provider listings. Test predictions (10/3/0 scoring), Fan Zone
                WebSocket chat, and continuous over-by-over simulation.
              </p>
            </div>
          </div>
          <div className="mt-5">
            <Button asChild variant="outline" size="sm" className="w-full justify-between">
              <Link href="/matches/demo">
                Open Demo Centre
                <AppIcon name="arrow_right" size={14} />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
