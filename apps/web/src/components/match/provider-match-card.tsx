"use client";

import Link from "next/link";
import { AppIcon, CricketIcon } from "@/components/icons";
import type { ApiMatchRecord, ApiProviderScoreLine } from "@/lib/api/types";
import { cn } from "@/lib/utils";

export function formatShortSync(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.toISOString().slice(11, 16)} UTC`;
}

export function formatScoreValues(score: ApiProviderScoreLine): {
  total: string;
  overs: string | null;
} {
  return {
    total: `${score.runs}/${score.wickets}`,
    overs: Number.isFinite(score.overs) ? `${score.overs} ov` : null,
  };
}

export function matchTeamScore(
  scores: ApiProviderScoreLine[],
  teamName: string,
  otherTeamName: string,
): ApiProviderScoreLine | null {
  const target = teamName.trim().toLowerCase();
  const other = otherTeamName.trim().toLowerCase();
  const exact = scores.find((s) => {
    const label = s.inningsLabel.toLowerCase();
    return label.includes(target) && !label.includes(other);
  });
  if (exact) return exact;
  return scores.find((s) => s.inningsLabel.toLowerCase().includes(target)) ?? null;
}

export function ProviderMatchCard({ match }: { match: ApiMatchRecord }) {
  const isLive = match.status === "live" || match.status === "innings_break";
  const isUpcoming = match.status === "upcoming";
  const syncLabel = formatShortSync(match.lastSyncedAt);
  const scores = match.scores ?? [];
  const hasAnyScore = scores.length > 0;
  const teamAScore = matchTeamScore(scores, match.teamAName, match.teamBName);
  const teamBScore = matchTeamScore(scores, match.teamBName, match.teamAName);
  const fallbackA = teamAScore ?? (!teamBScore && scores[0] ? scores[0] : null);
  const fallbackB = teamBScore ?? (scores.length >= 2 ? scores[1]! : null);
  const scoreA = fallbackA ? formatScoreValues(fallbackA) : null;
  const scoreB = fallbackB ? formatScoreValues(fallbackB) : null;

  return (
    <article className="group flex h-full min-w-0 flex-col justify-between rounded-lg border border-border bg-card p-5 transition-colors hover:bg-surface-secondary">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase",
                isLive
                  ? "border-danger/35 bg-danger-surface text-danger"
                  : isUpcoming
                    ? "border-border bg-surface-raised text-secondary-foreground"
                    : "border-border bg-surface-secondary text-muted-foreground",
              )}
            >
              {isLive && (
                <span className="size-1.5 rounded-full bg-danger animate-live-dot" aria-hidden="true" />
              )}
              {isLive ? "Live" : isUpcoming ? "Upcoming" : "Result"}
            </span>
            <span className="text-[11px] font-medium text-muted-foreground">{match.format}</span>
          </div>
          <span className="truncate text-[11px] text-muted-foreground">{match.series}</span>
        </div>

        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-sm border border-border bg-surface-secondary font-score text-[11px] font-bold tracking-wide text-foreground">
                {match.teamACode.slice(0, 3)}
              </span>
              <span className="truncate text-sm font-medium text-foreground">
                {match.teamAName}
              </span>
            </div>
            <div className="flex shrink-0 items-baseline gap-1.5 text-right tabular-stats">
              {scoreA ? (
                <>
                  <span className="font-score text-lg font-bold text-foreground">
                    {scoreA.total}
                  </span>
                  {scoreA.overs && (
                    <span className="text-[11px] text-muted-foreground">({scoreA.overs})</span>
                  )}
                </>
              ) : isUpcoming ? (
                <span className="text-[11px] font-medium text-muted-foreground">
                  {match.scheduledAt ? match.scheduledAt.slice(11, 16) || match.scheduledAt.slice(0, 10) : "TBD"}
                </span>
              ) : isLive ? (
                <span className="text-[11px] text-muted-foreground">
                  {hasAnyScore ? "Yet to bat" : "Pending"}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-sm border border-border bg-surface-secondary font-score text-[11px] font-bold tracking-wide text-foreground">
                {match.teamBCode.slice(0, 3)}
              </span>
              <span className="truncate text-sm font-medium text-foreground">
                {match.teamBName}
              </span>
            </div>
            <div className="flex shrink-0 items-baseline gap-1.5 text-right tabular-stats">
              {scoreB ? (
                <>
                  <span className="font-score text-lg font-bold text-foreground">
                    {scoreB.total}
                  </span>
                  {scoreB.overs && (
                    <span className="text-[11px] text-muted-foreground">({scoreB.overs})</span>
                  )}
                </>
              ) : isLive ? (
                <span className="text-[11px] text-muted-foreground">
                  {hasAnyScore ? "Yet to bat" : "Pending"}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <p className="mt-3.5 line-clamp-1 text-xs text-secondary-foreground">
          {match.statusText || match.tossSummary || (isUpcoming ? "Scheduled fixture" : "Result pending")}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          <span className="inline-flex min-w-0 items-center gap-1 truncate">
            <AppIcon name="map_pin" size={12} />
            <span className="truncate">{match.venue}</span>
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
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          {match.capabilities?.hasScorecard && (
            <span className="inline-flex items-center gap-1">
              <CricketIcon name="scoreboard" size={12} />
              Scorecard
            </span>
          )}
          {syncLabel && (
            <span className="inline-flex items-center gap-1 tabular-stats">
              <AppIcon name="clock" size={11} />
              {syncLabel}
            </span>
          )}
        </div>

        <Link
          href={`/matches/${match.id}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-foreground transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring"
        >
          Match Centre
          <AppIcon name="arrow_right" size={12} />
        </Link>
      </div>
    </article>
  );
}
