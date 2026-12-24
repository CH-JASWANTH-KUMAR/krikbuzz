"use client";

import * as React from "react";
import Link from "next/link";
import { AppIcon, CricketIcon } from "@/components/icons";
import { MatchCard } from "@/components/match/match-card";
import { EmptyState, ErrorState, HeroSkeleton } from "@/components/states/view-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMatches } from "@/hooks/use-krikbuzz-queries";
import { buildMatchDetailFromApi } from "@/lib/api/mappers";
import type { ApiMatchRecord, ApiProviderScoreLine } from "@/lib/api/types";
import { IS_DEMO_MODE } from "@/lib/config";
import { SAMPLE_MATCHES } from "@/lib/mocks/fixtures";
import { cn } from "@/lib/utils";
import { useConnectionStatus } from "@/providers/app-providers";

function formatShortSync(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(11, 16) + " UTC";
}

function formatScoreLine(score: ApiProviderScoreLine): string {
  const ov = Number.isFinite(score.overs) ? ` (${score.overs} ov)` : "";
  return `${score.runs}/${score.wickets}${ov}`;
}

function matchTeamScore(
  scores: ApiProviderScoreLine[],
  teamName: string,
  otherTeamName: string,
): ApiProviderScoreLine | null {
  const target = teamName.trim().toLowerCase();
  const other = otherTeamName.trim().toLowerCase();
  // Prefer an exact single-team match (handles CricAPI labels like "Philippines,Singapore Inning 1").
  const exact = scores.find((s) => {
    const label = s.inningsLabel.toLowerCase();
    return label.includes(target) && !label.includes(other);
  });
  if (exact) return exact;
  return scores.find((s) => s.inningsLabel.toLowerCase().includes(target)) ?? null;
}

function ProviderMatchCard({ match }: { match: ApiMatchRecord }) {
  const isLive = match.status === "live" || match.status === "innings_break";
  const isUpcoming = match.status === "upcoming";
  const syncLabel = formatShortSync(match.lastSyncedAt);
  const scores = match.scores ?? [];
  const hasAnyScore = scores.length > 0;
  const teamAScore = matchTeamScore(scores, match.teamAName, match.teamBName);
  const teamBScore = matchTeamScore(scores, match.teamBName, match.teamAName);
  const fallbackA = teamAScore ?? (!teamBScore && scores[0] ? scores[0] : null);
  const fallbackB = teamBScore ?? (scores.length >= 2 ? scores[1]! : null);

  return (
    <article
      className={cn(
        "flex h-full min-w-0 flex-col justify-between rounded-xl border bg-card p-4 transition-colors hover:bg-surface-raised/60",
        isLive ? "border-l-4 border-border border-l-primary" : "border-border",
      )}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className={cn(
                "px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase",
                isLive
                  ? "border-danger/40 bg-danger-surface text-danger"
                  : isUpcoming
                    ? "border-primary/40 bg-surface-raised text-accent"
                    : "border-border bg-muted text-muted-foreground",
              )}
            >
              {isLive ? "Live" : isUpcoming ? "Upcoming" : "Result"}
            </Badge>
            <span className="text-[11px] font-medium text-muted-foreground">{match.format}</span>
          </div>
          <span className="truncate text-[11px] text-muted-foreground">{match.series}</span>
        </div>

        <div className="mt-3.5 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-raised font-score text-xs font-bold text-foreground">
                {match.teamACode.slice(0, 3)}
              </span>
              <span className="truncate text-sm font-semibold text-foreground">
                {match.teamAName}
              </span>
            </div>
            {fallbackA ? (
              <span className="shrink-0 font-score text-base font-bold text-foreground tabular-stats">
                {formatScoreLine(fallbackA)}
              </span>
            ) : isLive ? (
              <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
                {hasAnyScore ? "Yet to bat" : "Score pending"}
              </span>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface-raised font-score text-xs font-bold text-foreground">
                {match.teamBCode.slice(0, 3)}
              </span>
              <span className="truncate text-sm font-semibold text-foreground">
                {match.teamBName}
              </span>
            </div>
            {fallbackB ? (
              <span className="shrink-0 font-score text-base font-bold text-foreground tabular-stats">
                {formatScoreLine(fallbackB)}
              </span>
            ) : isLive ? (
              <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
                {hasAnyScore ? "Yet to bat" : "Score pending"}
              </span>
            ) : null}
          </div>
        </div>

        {!hasAnyScore && !isUpcoming && (
          <p className="mt-2 text-[11px] font-medium text-muted-foreground">
            {isLive ? "Innings not started / score unavailable" : "Score unavailable"}
          </p>
        )}

        <p className="mt-3 text-xs font-medium text-secondary-foreground">
          {match.statusText || match.tossSummary || "Status pending"}
        </p>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1 truncate">
            <AppIcon name="map_pin" size={12} />
            {match.venue}
          </span>
          {match.scheduledAt && isUpcoming && (
            <span className="inline-flex items-center gap-1 tabular-stats">
              <AppIcon name="calendar" size={12} />
              {match.scheduledAt.slice(0, 10)}
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-medium">
          {match.capabilities?.hasScorecard && (
            <span className="inline-flex items-center gap-1 rounded bg-surface-raised px-1.5 py-0.5 text-secondary-foreground">
              <CricketIcon name="scoreboard" size={11} />
              Scorecard
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded bg-surface-raised px-1.5 py-0.5 text-muted-foreground">
            <CricketIcon name="ball" size={11} />
            {match.capabilities?.hasBallByBall ? "BBB Live" : "No BBB"}
          </span>
          {syncLabel && (
            <span className="inline-flex items-center gap-1 text-muted-foreground tabular-stats">
              <AppIcon name="clock" size={11} />
              {syncLabel}
            </span>
          )}
        </div>

        <Link
          href={`/matches/${match.id}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          Match Centre
          <AppIcon name="arrow_right" size={12} />
        </Link>
      </div>
    </article>
  );
}

export function HomeClient({ forceDemo = IS_DEMO_MODE }: { forceDemo?: boolean }) {
  const { setPreviewStatus } = useConnectionStatus();
  const matchesQuery = useMatches();

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "live" | "upcoming" | "completed">(
    "all",
  );
  const [formatFilter, setFormatFilter] = React.useState<"all" | "ODI" | "T20" | "TEST">("all");

  const rawMatches = React.useMemo(
    () => matchesQuery.data?.matches ?? [],
    [matchesQuery.data?.matches],
  );

  // Strict source separation: real homepage displays ONLY provider_live matches.
  // The mandatory challenge simulator remains separate at /matches/demo.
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
  }, [forceDemo, matchesQuery.isError, matchesQuery.isSuccess, matchesQuery.isLoading, providerMatches, setPreviewStatus]);

  // Explicit demo preview mode (ONLY when NEXT_PUBLIC_DEMO_MODE=true or unit test passes forceDemo)
  if (forceDemo) {
    const featured = SAMPLE_MATCHES[0]!;
    return (
      <div className="space-y-6">
        <section aria-labelledby="featured-heading">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h1
              id="featured-heading"
              className="font-score text-2xl font-bold tracking-wide text-foreground sm:text-3xl"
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
      <div className="space-y-4">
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

  const normalizedQuery = search.trim().toLowerCase();
  const isLiveStatus = (s: ApiMatchRecord["status"]) => s === "live" || s === "innings_break";

  const totalLiveCount = providerMatches.filter((m) => isLiveStatus(m.status)).length;
  const totalUpcomingCount = providerMatches.filter((m) => m.status === "upcoming").length;
  const totalCompletedCount = providerMatches.filter((m) => m.status === "completed").length;

  const filtered = providerMatches.filter((m) => {
    if (statusFilter === "live" && !isLiveStatus(m.status)) return false;
    if (statusFilter === "upcoming" && m.status !== "upcoming") return false;
    if (statusFilter === "completed" && m.status !== "completed") return false;
    if (formatFilter !== "all" && m.format.toUpperCase() !== formatFilter) return false;
    if (normalizedQuery) {
      const hay = `${m.teamAName} ${m.teamBName} ${m.series} ${m.venue}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const liveMatches = providerMatches.filter((m) => isLiveStatus(m.status));
  const filteredLiveMatches = filtered.filter((m) => isLiveStatus(m.status));
  const upcomingMatches = filtered.filter((m) => m.status === "upcoming");
  const completedMatches = filtered.filter((m) => m.status === "completed");
  const featuredLive = liveMatches[0] ?? null;
  const featuredLiveDetail = featuredLive ? buildMatchDetailFromApi(featuredLive, []) : null;

  const competitions = [...new Set(providerMatches.map((m) => m.series))].sort();
  const latestSyncIso =
    matchesQuery.data?.lastSyncedAt ??
    providerMatches.find((m) => m.lastSyncedAt)?.lastSyncedAt ??
    null;
  const latestSyncLabel = formatShortSync(latestSyncIso);

  return (
    <div className="min-w-0 space-y-8">
      {/* Editorial Top Section — Featured Real Live Match OR Honest No-Live State */}
      <section aria-labelledby="home-hero-heading">
        {featuredLive && featuredLiveDetail ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h1
                id="home-hero-heading"
                className="font-score text-2xl font-bold tracking-wide text-foreground sm:text-3xl"
              >
                Live Cricket
              </h1>
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <AppIcon name="shield_check" size={14} className="text-accent" />
                Verified provider data
              </span>
            </div>
            <ProviderMatchCard match={featuredLive} />
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-card p-6 sm:p-7">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-accent">
                  <CricketIcon name="live_match" size={14} />
                  CricketData.org live feed
                </div>
                <h1
                  id="home-hero-heading"
                  className="font-score text-3xl font-bold tracking-wide text-foreground"
                >
                  No live matches at the moment.
                </h1>
                <p className="max-w-xl text-sm text-muted-foreground">
                  {providerMatches.length > 0
                    ? `Showing ${providerMatches.length} real upcoming and completed fixtures synced from CricketData.org.`
                    : "Connect a valid CRICKET_API_KEY and sync to discover live and upcoming fixtures."}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="border-border bg-surface-raised text-foreground hover:bg-surface-hover"
                >
                  <Link href="/matches/demo">
                    Open Challenge Demo Centre
                    <AppIcon name="arrow_right" size={14} />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Search & Filter Toolbar (Real backend records only) */}
      <section id="fixtures" aria-label="Discover cricket matches" className="min-w-0 space-y-4">
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <AppIcon
              name="search"
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search team or tournament…"
              aria-label="Search matches by team or tournament"
              className="h-9 border-input bg-background pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:ring-ring"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter by status">
              {(
                [
                  { id: "all", label: `All (${providerMatches.length})` },
                  { id: "live", label: `Live (${totalLiveCount})` },
                  { id: "upcoming", label: `Upcoming (${totalUpcomingCount})` },
                  { id: "completed", label: `Completed (${totalCompletedCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={cn(
                    "rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors tabular-stats",
                    statusFilter === tab.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-surface-raised text-secondary-foreground hover:bg-surface-hover hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="h-4 w-px bg-border" aria-hidden="true" />

            <div className="flex items-center gap-1" role="group" aria-label="Filter by format">
              {(["all", "ODI", "T20", "TEST"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormatFilter(fmt)}
                  className={cn(
                    "rounded-md border px-2 py-1 text-xs font-semibold transition-colors",
                    formatFilter === fmt
                      ? "border-accent bg-surface-selected text-accent"
                      : "border-border bg-surface-raised text-secondary-foreground hover:bg-surface-hover hover:text-foreground",
                  )}
                >
                  {fmt === "all" ? "All formats" : fmt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Active Tournaments Summary Strip */}
        {competitions.length > 0 && (
          <div className="no-scrollbar flex w-full min-w-0 max-w-full items-center gap-2 overflow-x-auto pb-1">
            <span className="shrink-0 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              Competitions:
            </span>
            {competitions.map((comp) => (
              <button
                key={comp}
                type="button"
                onClick={() => setSearch(comp)}
                className="shrink-0 rounded-full border border-border bg-surface-raised px-3 py-1 text-xs font-medium text-secondary-foreground transition-colors hover:border-primary/60 hover:text-foreground"
              >
                {comp}
              </button>
            ))}
          </div>
        )}

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching fixtures"
            description="Adjust your search or filters to view synced CricketData.org fixtures."
            action={
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setFormatFilter("all");
                }}
              >
                Reset filters
              </Button>
            }
          />
        ) : (
          <div className="space-y-8">
            {filteredLiveMatches.length > 0 && (
              <section aria-labelledby="live-grid-heading" className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2
                    id="live-grid-heading"
                    className="font-score text-xl font-bold tracking-wide text-foreground"
                  >
                    Live Matches ({filteredLiveMatches.length})
                  </h2>
                  {latestSyncLabel && (
                    <span className="text-xs text-muted-foreground tabular-stats">
                      Last synced {latestSyncLabel}
                    </span>
                  )}
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredLiveMatches.map((m) => (
                    <ProviderMatchCard key={m.id} match={m} />
                  ))}
                </div>
              </section>
            )}

            {upcomingMatches.length > 0 && (
              <section aria-labelledby="upcoming-heading" className="space-y-3">
                <h2
                  id="upcoming-heading"
                  className="font-score text-xl font-bold tracking-wide text-foreground"
                >
                  Upcoming Fixtures ({upcomingMatches.length})
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {upcomingMatches.map((m) => (
                    <ProviderMatchCard key={m.id} match={m} />
                  ))}
                </div>
              </section>
            )}

            {completedMatches.length > 0 && (
              <section aria-labelledby="recent-heading" className="space-y-3">
                <h2
                  id="recent-heading"
                  className="font-score text-xl font-bold tracking-wide text-foreground"
                >
                  Recent Results ({completedMatches.length})
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {completedMatches.map((m) => (
                    <ProviderMatchCard key={m.id} match={m} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </section>

      {/* Subtle footer note separating Challenge Demo simulator from real provider listings */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-raised/50 px-4 py-3 text-xs text-muted-foreground">
        <span>
          Real matches sourced from CricketData.org. The always-live challenge simulator runs
          separately.
        </span>
        <Link href="/matches/demo" className="font-semibold text-accent hover:underline">
          Open Challenge Demo Centre →
        </Link>
      </div>
    </div>
  );
}
