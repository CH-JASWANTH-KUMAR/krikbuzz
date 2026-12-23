import * as React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { CommentaryFeed } from "@/components/commentary/commentary-feed";
import { PredictionsPanel } from "@/components/predictions/predictions-panel";
import { PlayerSummary } from "@/components/scoreboard/player-summary";
import { getSampleMatchById, SAMPLE_PREDICTIONS } from "@/lib/mocks/fixtures";

export default async function MatchOverviewPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const match = getSampleMatchById(matchId);
  if (!match) notFound();

  return (
    <div className="space-y-6">
      <PlayerSummary match={match} />

      <PredictionsPanel
        predictions={SAMPLE_PREDICTIONS.filter((p) => p.matchId === match.id || match.id === "demo")}
        compact
      />

      <section aria-labelledby="recent-comm-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="recent-comm-heading" className="text-base font-semibold text-foreground">
            Recent commentary
          </h2>
          <Link
            href={`/matches/${match.id}/commentary`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            Full commentary
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
        <CommentaryFeed balls={match.recentBalls} limit={4} compact />
      </section>
    </div>
  );
}
