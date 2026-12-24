"use client";

import Link from "next/link";
import { AppIcon } from "@/components/icons";
import { formatScoreValues, matchTeamScore } from "@/components/match/provider-match-card";
import type { ApiMatchRecord } from "@/lib/api/types";

export function LiveScoreTicker({ matches }: { matches: ApiMatchRecord[] }) {
  if (matches.length === 0) return null;

  return (
    <div
      aria-label="Live match score ticker"
      className="no-scrollbar flex items-center gap-3 overflow-x-auto rounded-lg border border-border bg-navigation px-3 py-2"
    >
      <span className="inline-flex shrink-0 items-center gap-1.5 border-r border-border pr-3 text-[10px] font-semibold tracking-wider text-danger uppercase">
        <span className="size-1.5 rounded-full bg-danger animate-live-dot" aria-hidden="true" />
        Live
      </span>
      <div className="flex items-center gap-3">
        {matches.slice(0, 8).map((match) => {
          const scores = match.scores ?? [];
          const scoreA = matchTeamScore(scores, match.teamAName, match.teamBName);
          const scoreB = matchTeamScore(scores, match.teamBName, match.teamAName);
          const fmtA = scoreA ? formatScoreValues(scoreA) : null;
          const fmtB = scoreB ? formatScoreValues(scoreB) : null;

          return (
            <Link
              key={match.id}
              href={`/matches/${match.id}`}
              className="inline-flex shrink-0 items-center gap-2.5 rounded-sm border border-border bg-card px-3 py-1.5 text-xs transition-colors hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="font-score text-sm font-bold tracking-wide text-foreground">
                {match.teamACode.slice(0, 3)}
              </span>
              {fmtA && (
                <span className="font-semibold text-foreground tabular-stats">{fmtA.total}</span>
              )}
              <span className="text-[10px] text-muted-foreground">vs</span>
              <span className="font-score text-sm font-bold tracking-wide text-foreground">
                {match.teamBCode.slice(0, 3)}
              </span>
              {fmtB && (
                <span className="font-semibold text-foreground tabular-stats">{fmtB.total}</span>
              )}
              <AppIcon name="chevron_right" size={12} className="text-muted-foreground" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
