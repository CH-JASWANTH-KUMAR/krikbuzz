"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, MessageSquare, Sparkles, Target, Trophy } from "lucide-react";
import { MatchCard } from "@/components/match/match-card";
import { FadeContent } from "@/components/react-bits/fade-content";
import { SpotlightCard } from "@/components/react-bits/spotlight-card";
import { EmptyState, ErrorState, HeroSkeleton } from "@/components/states/view-states";
import { useMatches } from "@/hooks/use-krikbuzz-queries";
import { buildMatchDetailFromApi } from "@/lib/api/mappers";
import { IS_DEMO_MODE } from "@/lib/config";
import { SAMPLE_MATCHES } from "@/lib/mocks/fixtures";
import { useConnectionStatus } from "@/providers/app-providers";
import type { MatchDetail } from "@/lib/mocks/types";

const HUB_SHORTCUTS = [
  {
    href: (id: string) => `/matches/${id}/predictions`,
    title: "Over Predictions",
    description: "Pick 0–5, 6–10 or 11+ before each over locks.",
    icon: Target,
    asset: "/icons/target-dynamic-color.png",
  },
  {
    href: (id: string) => `/matches/${id}/leaderboard`,
    title: "Leaderboard",
    description: "Track exact hits and match rankings live.",
    icon: Trophy,
    asset: "/icons/trophy-dynamic-color.png",
  },
  {
    href: (id: string) => `/matches/${id}/fan-zone`,
    title: "Fan Zone Chat",
    description: "Moderated real-time reactions with fans.",
    icon: MessageSquare,
    asset: "/icons/chat-bubble-dynamic-color.png",
  },
  {
    href: (id: string) => `/matches/${id}/ask`,
    title: "Ask the Match",
    description: "Grounded answers from persisted ball data.",
    icon: Sparkles,
    asset: "/icons/flash-dynamic-color.png",
  },
] as const;

export function HomeClient({ forceDemo = IS_DEMO_MODE }: { forceDemo?: boolean }) {
  const query = useMatches();
  const { setPreviewStatus } = useConnectionStatus();

  React.useEffect(() => {
    if (forceDemo) {
      setPreviewStatus("preview");
      return;
    }
    if (query.isError) {
      setPreviewStatus("error");
    } else if (query.isSuccess) {
      setPreviewStatus("live");
    } else if (query.isLoading) {
      setPreviewStatus("connecting");
    }
  }, [forceDemo, query.isError, query.isSuccess, query.isLoading, setPreviewStatus]);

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
        description="Could not reach GET /api/matches on the Krikbuzz API server."
        hints={[
          "Ensure PostgreSQL is running and DATABASE_URL is configured in the root .env file.",
          "Start the API and web servers together using `pnpm dev` from the repository root.",
          "Run `pnpm dev:ready` to verify /api/health, /api/matches, and demo ball history.",
        ]}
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
    <FadeContent className="space-y-8">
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

      <section aria-label="Match experience shortcuts">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 className="font-score text-xl font-bold tracking-wide text-foreground">
            Inside the Match Centre
          </h2>
          <Link
            href={`/matches/${featuredMatch.id}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
          >
            Full overview
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {HUB_SHORTCUTS.map((item) => {
            const Icon = item.icon;
            return (
              <SpotlightCard key={item.title} className="group">
                <Link
                  href={item.href(featuredMatch.id)}
                  className="flex h-full flex-col justify-between p-4 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-surface-raised text-accent">
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.asset}
                      alt=""
                      aria-hidden="true"
                      className="size-10 object-contain opacity-90 transition-transform duration-200 group-hover:scale-105"
                    />
                  </div>
                  <div className="mt-4">
                    <p className="text-sm font-semibold text-foreground">{item.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
                  </div>
                </Link>
              </SpotlightCard>
            );
          })}
        </div>
      </section>

      {otherMatches.length > 0 && (
        <section aria-labelledby="matches-heading">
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
    </FadeContent>
  );
}
