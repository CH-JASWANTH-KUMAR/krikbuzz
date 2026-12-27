"use client";

import * as React from "react";
import { ArrowUp, Radio, Share2 } from "lucide-react";
import { BallPill } from "@/components/match/ball-pill";
import { ShareMomentDialog } from "@/components/match/share-moment-dialog";
import { FadeContent } from "@/components/react-bits/fade-content";
import { EmptyState } from "@/components/states/view-states";
import { Button } from "@/components/ui/button";
import { IS_DEMO_MODE } from "@/lib/config";
import { cn } from "@/lib/utils";
import type { BallRecord } from "@/lib/mocks/types";

type FilterMode = "all" | "boundaries" | "wickets";

interface OverGroup {
  overNumber: number;
  runs: number;
  wickets: number;
  balls: BallRecord[];
}

function groupByOver(balls: BallRecord[]): OverGroup[] {
  const map = new Map<number, OverGroup>();
  for (const ball of balls) {
    const existing = map.get(ball.overNumber);
    if (existing) {
      existing.balls.push(ball);
      existing.runs += ball.runs;
      if (ball.isWicket) existing.wickets += 1;
    } else {
      map.set(ball.overNumber, {
        overNumber: ball.overNumber,
        runs: ball.runs,
        wickets: ball.isWicket ? 1 : 0,
        balls: [ball],
      });
    }
  }
  for (const group of map.values()) {
    // Always preserve strict descending delivery order regardless of when AI updates arrive.
    group.balls.sort((a, b) => b.seq - a.seq);
  }
  return [...map.values()].sort((a, b) => b.overNumber - a.overNumber);
}

export function CommentaryFeed({
  balls,
  limit,
  compact = false,
  matchId = "demo",
  matchTitle = "Krikbuzz Live Match",
}: {
  balls: BallRecord[];
  limit?: number;
  compact?: boolean;
  matchId?: string;
  matchTitle?: string;
}) {
  const [filter, setFilter] = React.useState<FilterMode>("all");
  const [showJumpToLatest, setShowJumpToLatest] = React.useState(false);
  const [shareBall, setShareBall] = React.useState<BallRecord | null>(null);
  const topRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (compact) return;
    const onScroll = () => {
      setShowJumpToLatest(window.scrollY > 420);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [compact]);

  const filtered = React.useMemo(() => {
    const base =
      filter === "boundaries"
        ? balls.filter((b) => b.isBoundary)
        : filter === "wickets"
          ? balls.filter((b) => b.isWicket)
          : balls;
    return limit ? base.slice(0, limit) : base;
  }, [balls, filter, limit]);

  const overGroups = React.useMemo(() => groupByOver(filtered), [filtered]);

  if (balls.length === 0) {
    return (
      <EmptyState
        title="No commentary yet"
        description="Ball-by-ball updates and one-line commentary will appear here once play begins."
      />
    );
  }

  return (
    <FadeContent>
      <div ref={topRef} className="space-y-4">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" role="group" aria-label="Filter commentary">
            {(
              [
                { id: "all", label: "All balls" },
                { id: "boundaries", label: "Boundaries" },
                { id: "wickets", label: "Wickets" },
              ] as const
            ).map((item) => (
              <Button
                key={item.id}
                type="button"
                size="sm"
                variant={filter === item.id ? "default" : "outline"}
                onClick={() => setFilter(item.id)}
                className={cn(
                  "min-h-[36px] rounded-full text-xs",
                  filter === item.id &&
                    "bg-primary text-primary-foreground hover:bg-primary-hover",
                )}
              >
                {item.label}
              </Button>
            ))}
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs text-text-subtle">
            <Radio className="size-3.5 text-accent" aria-hidden="true" />
            {IS_DEMO_MODE ? "Sample commentary feed" : "Live delivery feed"}
          </span>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching deliveries"
          description={`No ${filter} recorded in the current sequence.`}
          action={
            <Button variant="outline" size="sm" onClick={() => setFilter("all")}>
              Show all balls
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {overGroups.map((group) => (
            <section
              key={group.overNumber}
              aria-label={`Over ${group.overNumber}`}
              className="overflow-hidden rounded-xl border border-border bg-card"
            >
              {!compact && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-raised/70 px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-score text-base font-bold tracking-wide text-foreground tabular-stats">
                      OVER {group.overNumber}
                    </span>
                    <span className="rounded-md bg-background/60 px-2 py-0.5 text-[11px] font-semibold text-muted-foreground tabular-stats">
                      {group.runs} run{group.runs === 1 ? "" : "s"}
                      {group.wickets > 0
                        ? ` · ${group.wickets} wkt${group.wickets === 1 ? "" : "s"}`
                        : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {group.balls
                      .slice()
                      .reverse()
                      .map((b) => (
                        <BallPill
                          key={`sum-${b.seq}`}
                          label={b.label}
                          eventType={b.eventType}
                          size="sm"
                        />
                      ))}
                  </div>
                </div>
              )}

              <ol className="divide-y divide-border/80">
                {group.balls.map((ball) => (
                  <li
                    key={ball.seq}
                    className={cn(
                      "flex items-start gap-3.5 border-l-2 px-4 py-3.5 transition-colors hover:bg-surface-raised/50",
                      ball.isWicket
                        ? "border-l-danger bg-danger-surface/30"
                        : ball.eventType === "six"
                          ? "border-l-primary bg-surface-selected/30"
                          : ball.eventType === "four"
                            ? "border-l-accent bg-surface-selected/15"
                            : "border-l-transparent",
                    )}
                  >
                    <div className="flex w-11 shrink-0 flex-col items-center gap-1 pt-0.5">
                      <span className="text-xs font-semibold text-muted-foreground tabular-stats">
                        {ball.overLabel}
                      </span>
                      <BallPill label={ball.label} eventType={ball.eventType} size="sm" />
                    </div>

                    <div className="min-w-0 max-w-[70ch] flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-semibold text-foreground">
                          {ball.bowler} to {ball.batter}
                        </p>
                        {ball.isWicket && (
                          <span className="rounded bg-danger-solid px-1.5 py-0.5 text-[10px] font-bold text-white">
                            WICKET
                          </span>
                        )}
                        {ball.eventType === "four" && (
                          <span className="rounded bg-surface-selected px-1.5 py-0.5 text-[10px] font-bold text-event-four">
                            FOUR
                          </span>
                        )}
                        {ball.eventType === "six" && (
                          <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-white">
                            SIX
                          </span>
                        )}
                        {ball.eventType === "wide" && (
                          <span className="rounded bg-warning-surface px-1.5 py-0.5 text-[10px] font-bold text-warning">
                            WIDE
                          </span>
                        )}
                        {ball.eventType === "no_ball" && (
                          <span className="rounded bg-warning-surface px-1.5 py-0.5 text-[10px] font-bold text-warning">
                            NO BALL
                          </span>
                        )}
                        <span
                          className={cn(
                            "rounded border px-1.5 py-0.5 text-[10px] font-medium",
                            ball.isAiGenerated
                              ? "border-border bg-surface-selected text-foreground"
                              : "border-border/70 bg-surface-secondary text-muted-foreground",
                          )}
                          title={
                            ball.isAiGenerated
                              ? "AI-generated commentary"
                              : "Immediate deterministic commentary"
                          }
                        >
                          {ball.isAiGenerated ? "AI" : "Live"}
                        </span>
                        <span className="ml-auto inline-flex items-center gap-2 text-[10px] text-text-subtle tabular-stats">
                          {(ball.isWicket || ball.isBoundary) && (
                            <button
                              type="button"
                              onClick={() => setShareBall(ball)}
                              aria-label={`Share ball ${ball.seq}`}
                              className="inline-flex items-center gap-1 rounded border border-border bg-surface-secondary px-1.5 py-0.5 text-[10px] font-medium text-secondary-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <Share2 className="size-2.5" aria-hidden="true" />
                              Share
                            </button>
                          )}
                          <span>#{ball.seq}</span>
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        {ball.commentary}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}

      {!compact && showJumpToLatest && (
        <div className="fixed right-4 bottom-20 z-30 md:bottom-6">
          <Button
            size="sm"
            onClick={() => topRef.current?.scrollIntoView({ behavior: "smooth" })}
            className="rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary-hover"
          >
            <ArrowUp className="size-3.5" aria-hidden="true" />
            Jump to latest
          </Button>
        </div>
      )}
      {shareBall && (
        <ShareMomentDialog
          matchId={matchId}
          matchTitle={matchTitle}
          ball={shareBall}
          onClose={() => setShareBall(null)}
        />
      )}
      </div>
    </FadeContent>
  );
}
