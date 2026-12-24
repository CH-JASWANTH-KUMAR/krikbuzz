"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { AppIcon } from "@/components/icons";
import { ProviderMatchCard, formatShortSync } from "@/components/match/provider-match-card";
import { EmptyState, ErrorState, HeroSkeleton } from "@/components/states/view-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMatches } from "@/hooks/use-krikbuzz-queries";
import type { ApiMatchRecord } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 12;

export function MatchesClient() {
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get("status");
  const initialQuery = searchParams.get("q") ?? "";

  const matchesQuery = useMatches();
  const [search, setSearch] = React.useState(initialQuery);
  const [statusFilter, setStatusFilter] = React.useState<"all" | "live" | "upcoming" | "completed">(
    initialStatus === "live" || initialStatus === "upcoming" || initialStatus === "completed"
      ? initialStatus
      : "all",
  );
  const [formatFilter, setFormatFilter] = React.useState<"all" | "ODI" | "T20" | "TEST">("all");
  const [selectedCompetition, setSelectedCompetition] = React.useState<string>("all");
  const [page, setPage] = React.useState(1);

  const rawMatches = React.useMemo(
    () => matchesQuery.data?.matches ?? [],
    [matchesQuery.data?.matches],
  );
  const providerMatches = React.useMemo(
    () => rawMatches.filter((m) => m.source === "provider_live"),
    [rawMatches],
  );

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

  const latestSyncLabel = formatShortSync(
    matchesQuery.data?.lastSyncedAt ??
      providerMatches.find((m) => m.lastSyncedAt)?.lastSyncedAt ??
      null,
  );

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col gap-2 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-score text-3xl font-bold tracking-wide text-foreground sm:text-4xl">
            Matches
          </h1>
          <p className="mt-1 text-sm text-secondary-foreground">
            Browse all synced live, upcoming, and completed fixtures by competition and format.
          </p>
        </div>
        {latestSyncLabel && (
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-stats">
            <AppIcon name="clock" size={13} />
            Last updated {latestSyncLabel}
          </span>
        )}
      </div>

      {/* Filters toolbar */}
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
              }}
              placeholder="Search team, venue, or series…"
              aria-label="Search matches"
              className="h-9 border-input bg-background pl-9 text-sm text-foreground placeholder:text-muted-foreground"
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
                  onClick={() => {
                    setStatusFilter(tab.id);
                    setPage(1);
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

            <div className="hidden h-4 w-px bg-border sm:block" aria-hidden="true" />

            <div className="flex items-center gap-1" role="group" aria-label="Filter by format">
              {(["all", "ODI", "T20", "TEST"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => {
                    setFormatFilter(fmt);
                    setPage(1);
                  }}
                  className={cn(
                    "rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors",
                    formatFilter === fmt
                      ? "border-foreground bg-surface-selected text-foreground"
                      : "border-border bg-surface-secondary text-secondary-foreground hover:text-foreground",
                  )}
                >
                  {fmt === "all" ? "All formats" : fmt}
                </button>
              ))}
            </div>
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
