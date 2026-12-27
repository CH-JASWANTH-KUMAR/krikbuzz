"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AppIcon } from "@/components/icons";
import { ProviderMatchCard, formatShortSync } from "@/components/match/provider-match-card";
import { EmptyState, ErrorState, HeroSkeleton } from "@/components/states/view-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMatches } from "@/hooks/use-krikbuzz-queries";
import type { ApiMatchRecord } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 12;

type FormatId = "all" | "ODI" | "T20" | "TEST";

const FORMAT_TILES: Array<{
  id: FormatId;
  label: string;
  caption: string;
  image?: string;
}> = [
  {
    id: "all",
    label: "All Formats",
    caption: "Every synced fixture",
    image: "/media/cricket/stadium-floodlights.webp",
  },
  {
    id: "ODI",
    label: "ODI",
    caption: "50-over internationals & List A",
    image: "/media/cricket/bat-and-ball.webp",
  },
  {
    id: "T20",
    label: "T20",
    caption: "High-tempo night cricket",
    image: "/media/cricket/stadium-dusk.webp",
  },
  {
    id: "TEST",
    label: "Test",
    caption: "Multi-day red-ball cricket",
    image: "/media/cricket/red-ball-closeup.webp",
  },
];

export function MatchesClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const initialStatus = searchParams.get("status");
  const initialQuery = searchParams.get("q") ?? "";
  const initialFormat = (searchParams.get("format") ?? "all").toUpperCase();

  const matchesQuery = useMatches();
  const [search, setSearch] = React.useState(initialQuery);
  const [statusFilter, setStatusFilter] = React.useState<"all" | "live" | "upcoming" | "completed">(
    initialStatus === "live" || initialStatus === "upcoming" || initialStatus === "completed"
      ? initialStatus
      : "all",
  );
  const [formatFilter, setFormatFilter] = React.useState<FormatId>(
    initialFormat === "ODI" || initialFormat === "T20" || initialFormat === "TEST"
      ? (initialFormat as FormatId)
      : "all",
  );
  const [selectedCompetition, setSelectedCompetition] = React.useState<string>("all");
  const [page, setPage] = React.useState(1);
  const [isAgeStale, setIsAgeStale] = React.useState(false);

  const syncUrlParams = React.useCallback(
    (next: { status?: string; format?: string; q?: string }) => {
      const params = new URLSearchParams(searchParams.toString());
      if (next.status !== undefined) {
        if (next.status === "all") params.delete("status");
        else params.set("status", next.status);
      }
      if (next.format !== undefined) {
        if (next.format === "all") params.delete("format");
        else params.set("format", next.format);
      }
      if (next.q !== undefined) {
        if (!next.q.trim()) params.delete("q");
        else params.set("q", next.q.trim());
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const rawMatches = React.useMemo(
    () => matchesQuery.data?.matches ?? [],
    [matchesQuery.data?.matches],
  );
  const providerMatches = React.useMemo(
    () => rawMatches.filter((m) => m.source === "provider_live"),
    [rawMatches],
  );
  const providerStatus = matchesQuery.data?.providerStatus ?? null;
  const lastSyncIso =
    matchesQuery.data?.lastSyncedAt ??
    providerStatus?.lastSuccessfulSyncAt ??
    providerMatches.find((m) => m.lastSyncedAt)?.lastSyncedAt ??
    null;

  React.useEffect(() => {
    if (!lastSyncIso) {
      queueMicrotask(() => setIsAgeStale(false));
      return;
    }
    const staleByAge = Date.now() - Date.parse(lastSyncIso) > 6 * 60 * 60 * 1000;
    queueMicrotask(() => setIsAgeStale(staleByAge));
  }, [lastSyncIso]);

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
        title="Unable to load matches"
        description="Could not reach GET /api/matches on the Krikbuzz API server."
        onRetry={() => void matchesQuery.refetch()}
      />
    );
  }

  const isLiveStatus = (s: ApiMatchRecord["status"]) => s === "live" || s === "innings_break";
  const normalizedQuery = search.trim().toLowerCase();
  const competitions = [...new Set(providerMatches.map((m) => m.series))].sort();

  const totalLiveCount = providerMatches.filter((m) => isLiveStatus(m.status)).length;
  const totalUpcomingCount = providerMatches.filter((m) => m.status === "upcoming").length;
  const totalCompletedCount = providerMatches.filter((m) => m.status === "completed").length;

  const formatCounts: Record<FormatId, number> = {
    all: providerMatches.length,
    ODI: providerMatches.filter((m) => m.format.toUpperCase() === "ODI").length,
    T20: providerMatches.filter((m) => m.format.toUpperCase() === "T20").length,
    TEST: providerMatches.filter((m) => m.format.toUpperCase() === "TEST").length,
  };

  const filtered = providerMatches.filter((m) => {
    if (statusFilter === "live" && !isLiveStatus(m.status)) return false;
    if (statusFilter === "upcoming" && m.status !== "upcoming") return false;
    if (statusFilter === "completed" && m.status !== "completed") return false;
    if (formatFilter !== "all" && m.format.toUpperCase() !== formatFilter) return false;
    if (selectedCompetition !== "all" && m.series !== selectedCompetition) return false;
    if (normalizedQuery) {
      const hay = `${m.teamAName} ${m.teamBName} ${m.series} ${m.venue}`.toLowerCase();
      if (!hay.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const grouped = new Map<string, ApiMatchRecord[]>();
  for (const m of paginated) {
    const key = m.series || "Other Fixtures";
    const list = grouped.get(key) ?? [];
    list.push(m);
    grouped.set(key, list);
  }

  const latestSyncLabel = formatShortSync(lastSyncIso);
  const isProviderStale = Boolean(
    providerStatus?.quotaExhausted || providerStatus?.lastError || isAgeStale,
  );

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col gap-2 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-score text-3xl font-bold tracking-wide text-foreground sm:text-4xl">
            Matches
          </h1>
          <p className="mt-1 text-sm text-secondary-foreground">
            Real fixtures synced from CricketData.org across live, upcoming, and completed matches.
          </p>
        </div>
        {latestSyncLabel && (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-stats">
            <AppIcon name="clock" size={13} />
            Last synced {latestSyncLabel}
          </span>
        )}
      </div>

      {/* Restrained provider status & data-source transparency banner */}
      <section
        aria-label="Provider data status"
        className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-foreground">
              Real provider data · CricketData.org
            </span>
            <span
              className={cn(
                "rounded-sm border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                providerStatus?.quotaExhausted
                  ? "border-warning/40 bg-warning-surface text-warning"
                  : isProviderStale
                    ? "border-border bg-surface-secondary text-muted-foreground"
                    : lastSyncIso
                      ? "border-border bg-surface-selected text-foreground"
                      : "border-border bg-surface-secondary text-muted-foreground",
              )}
            >
              {providerStatus?.quotaExhausted
                ? "Quota protected · Stale"
                : isProviderStale
                  ? "Stale snapshot"
                  : lastSyncIso
                    ? "Synced"
                    : "Sync pending"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {totalLiveCount === 0
              ? providerMatches.length === 0
                ? "No CricketData fixtures have been synced yet. Scheduled polling is kept conservative to protect the 100 hits/day free tier."
                : "No live real-world matches are currently in progress. Cached fixtures and scores remain available below."
              : `${totalLiveCount} live match${totalLiveCount === 1 ? "" : "es"} in the latest snapshot. Free-tier scores may lag real time by a few minutes.`}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {totalLiveCount === 0 && totalUpcomingCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() => {
                setStatusFilter("upcoming");
                setPage(1);
                syncUrlParams({ status: "upcoming" });
              }}
            >
              Upcoming ({totalUpcomingCount})
            </Button>
          )}
          <Button asChild size="sm" variant="secondary" className="text-xs">
            <Link href="/matches/demo">Open Demo Centre (Simulation)</Link>
          </Button>
        </div>
      </section>

      {/* Image-based format selector */}
      <section aria-label="Filter by cricket format" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {FORMAT_TILES.map((tile) => {
          const active = formatFilter === tile.id;
          return (
            <button
              key={tile.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setFormatFilter(tile.id);
                setPage(1);
                syncUrlParams({ format: tile.id });
              }}
              className={cn(
                "group relative flex h-28 flex-col justify-between overflow-hidden rounded-lg border p-3.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:h-32",
                active
                  ? "border-foreground bg-surface-selected"
                  : "border-border bg-card hover:border-muted-foreground",
              )}
            >
              {tile.image && (
                <Image
                  src={tile.image}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className={cn(
                    "pointer-events-none object-cover grayscale-[50%] transition-transform duration-300 group-hover:scale-105",
                    active ? "opacity-65" : "opacity-45 group-hover:opacity-55",
                  )}
                  aria-hidden="true"
                />
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/95 via-background/60 to-background/30 dark:from-black/85 dark:via-black/50 dark:to-black/25"
              />
              <div className="relative z-10 flex items-center justify-between">
                <span className="font-score text-xl font-bold tracking-wide text-foreground sm:text-2xl">
                  {tile.label}
                </span>
                <span
                  className={cn(
                    "rounded-sm border px-1.5 py-0.5 text-[11px] font-semibold tabular-stats",
                    active
                      ? "border-foreground bg-primary text-primary-foreground"
                      : "border-border bg-card/80 text-secondary-foreground",
                  )}
                >
                  {formatCounts[tile.id]}
                </span>
              </div>
              <p className="relative z-10 line-clamp-1 text-[11px] font-medium text-secondary-foreground">
                {tile.caption}
              </p>
            </button>
          );
        })}
      </section>

      {/* Search & status toolbar */}
      <div className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-sm">
            <AppIcon
              name="search"
              size={15}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
                syncUrlParams({ q: e.target.value });
              }}
              placeholder="Search team, venue, or series…"
              aria-label="Search matches"
              className="h-9 border-input bg-background pl-9 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </div>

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
                onClick={() => {
                  setStatusFilter(tab.id);
                  setPage(1);
                  syncUrlParams({ status: tab.id });
                }}
                className={cn(
                  "rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors tabular-stats",
                  statusFilter === tab.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-surface-secondary text-secondary-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {competitions.length > 1 && (
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-border pt-3">
            <span className="mr-1 shrink-0 text-[11px] font-medium text-muted-foreground">
              Competition
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedCompetition("all");
                setPage(1);
              }}
              className={cn(
                "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                selectedCompetition === "all"
                  ? "border-foreground bg-surface-selected text-foreground"
                  : "border-border bg-surface-secondary text-muted-foreground hover:text-foreground",
              )}
            >
              All series
            </button>
            {competitions.map((comp) => (
              <button
                key={comp}
                type="button"
                onClick={() => {
                  setSelectedCompetition(comp);
                  setPage(1);
                }}
                className={cn(
                  "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                  selectedCompetition === comp
                    ? "border-foreground bg-surface-selected text-foreground"
                    : "border-border bg-surface-secondary text-muted-foreground hover:text-foreground",
                )}
              >
                {comp}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Grouped match results */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No matches found"
          description="Try clearing your search term or switching filters."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
                setFormatFilter("all");
                setSelectedCompetition("all");
                setPage(1);
                syncUrlParams({ status: "all", format: "all", q: "" });
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          {[...grouped.entries()].map(([series, items]) => (
            <section key={series} className="space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h2 className="font-score text-xl font-bold tracking-wide text-foreground">
                  {series}
                </h2>
                <span className="text-xs text-muted-foreground tabular-stats">
                  {items.length} {items.length === 1 ? "fixture" : "fixtures"}
                </span>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((m) => (
                  <ProviderMatchCard key={m.id} match={m} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
          <span className="tabular-stats">
            Page {safePage} of {totalPages} · {filtered.length} total fixtures
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
