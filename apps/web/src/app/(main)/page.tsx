import { Suspense } from "react";
import { MatchCard } from "@/components/match/match-card";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import { SAMPLE_MATCHES } from "@/lib/mocks/fixtures";

export default function HomePage() {
  const featuredMatch = SAMPLE_MATCHES.find((m) => m.id === "demo") ?? SAMPLE_MATCHES[0];
  const otherMatches = SAMPLE_MATCHES.filter((m) => m.id !== featuredMatch?.id);

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-12">
      <section aria-labelledby="featured-heading">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h1
            id="featured-heading"
            className="font-score text-2xl font-bold tracking-wide text-foreground sm:text-3xl"
          >
            Featured Live Match
          </h1>
          <span className="text-xs text-muted-foreground">
            Always-live demo fixture · Preview mode
          </span>
        </div>
        {featuredMatch && <MatchCard match={featuredMatch} featured />}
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

      <Suspense fallback={null}>
        <MobileBottomNav matchId={featuredMatch?.id ?? "demo"} />
      </Suspense>
    </div>
  );
}
