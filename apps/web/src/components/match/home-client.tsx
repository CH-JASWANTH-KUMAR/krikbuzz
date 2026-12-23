"use client";

import * as React from "react";
import { MatchCard } from "@/components/match/match-card";
import { EmptyState, ErrorState, HeroSkeleton } from "@/components/states/view-states";
import { useMatches } from "@/hooks/use-krikbuzz-queries";
import { buildMatchDetailFromApi } from "@/lib/api/mappers";
import { IS_DEMO_MODE } from "@/lib/config";
import { SAMPLE_MATCHES } from "@/lib/mocks/fixtures";
import type { MatchDetail } from "@/lib/mocks/types";

export function HomeClient({ forceDemo = IS_DEMO_MODE }: { forceDemo?: boolean }) {
  const query = useMatches();

  const matches = React.useMemo<MatchDetail[]>(() => {
    if (forceDemo) return SAMPLE_MATCHES;
    const rows = query.data?.matches ?? [];
    return rows.map((row) => buildMatchDetailFromApi(row, []));
  }, [forceDemo, query.data]);

  if (!forceDemo && query.isLoading) {
    return (
      <div className="space-y-4">
        <HeroSkeleton />
      </div>
    );
  }

  if (!forceDemo && query.isError) {
    return (
      <ErrorState
        title="Unable to load matches"
        description="Could not reach GET /api/matches. Verify the API server is running and NEXT_PUBLIC_API_URL is set."
        onRetry={() => void query.refetch()}
      />
    );
  }

  const featuredMatch = matches.find((m) => m.id === "demo") ?? matches[0];
  const otherMatches = matches.filter((m) => m.id !== featuredMatch?.id);

  if (!featuredMatch) {
    return (
      <EmptyState
        title="No matches available"
        description="No live or scheduled matches were returned by the server yet."
      />
    );
  }

  return (
    <>
      <section aria-labelledby="featured-heading">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h1
            id="featured-heading"
            className="font-score text-2xl font-bold tracking-wide text-foreground sm:text-3xl"
          >
            Featured Live Match
          </h1>
          <span className="text-xs text-muted-foreground">
            {forceDemo ? "Always-live demo fixture · Preview mode" : "Live from Krikbuzz API"}
          </span>
        </div>
        <MatchCard match={featuredMatch} featured />
      </section>

      {otherMatches.length > 0 && (
        <section aria-labelledby="matches-heading" className="mt-8">
          <h2
            id="matches-heading"
            className="mb-3 font-score text-xl font-bold tracking-wide text-foreground"
          >
            Upcoming &amp; Recent Fixtures
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {otherMatches.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
