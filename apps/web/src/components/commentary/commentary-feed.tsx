"use client";

import * as React from "react";
import { ArrowUp, Sparkles } from "lucide-react";
import { BallPill } from "@/components/match/ball-pill";
import { EmptyState } from "@/components/states/view-states";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { BallRecord } from "@/lib/mocks/types";

type FilterMode = "all" | "boundaries" | "wickets";

export function CommentaryFeed({
  balls,
  limit,
  compact = false,
}: {
  balls: BallRecord[];
  limit?: number;
  compact?: boolean;
}) {
  const [filter, setFilter] = React.useState<FilterMode>("all");
  const [showJumpToLatest, setShowJumpToLatest] = React.useState(false);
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

  if (balls.length === 0) {
    return (
      <EmptyState
        title="No commentary yet"
        description="Ball-by-ball updates and one-line commentary will appear here once play begins."
      />
    );
  }

  return (
    <div ref={topRef} className="space-y-3">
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
                  filter === item.id && "bg-primary text-primary-foreground hover:bg-primary-hover",
                )}
              >
                {item.label}
              </Button>
            ))}
          </div>

          <span className="inline-flex items-center gap-1 text-xs text-text-subtle">
            <Sparkles className="size-3.5 text-accent" aria-hidden="true" />
            Sample AI commentary
          </span>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching deliveries"
          description={`No ${filter} recorded in the current sample sequence.`}
          action={
            <Button variant="outline" size="sm" onClick={() => setFilter("all")}>
              Show all balls
            </Button>
          }
        />
      ) : (
        <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {filtered.map((ball) => (
            <li
              key={ball.seq}
              className={cn(
                "flex items-start gap-3.5 px-4 py-3.5 transition-colors hover:bg-surface-raised/60",
                ball.isWicket && "bg-danger-surface/35",
                ball.eventType === "six" && "bg-surface-selected/35",
              )}
            >
              <div className="flex w-11 shrink-0 flex-col items-center gap-1 pt-0.5">
                <span className="text-xs font-semibold text-muted-foreground tabular-stats">
                  {ball.overLabel}
                </span>
                <BallPill label={ball.label} eventType={ball.eventType} size="sm" />
              </div>

              <div className="min-w-0 flex-1 max-w-[70ch]">
                <p className="text-xs font-semibold text-foreground">
                  {ball.bowler} to {ball.batter}
                  {ball.isWicket && (
                    <span className="ml-2 rounded bg-danger-solid px-1.5 py-0.5 text-[10px] font-bold text-white">
                      WICKET
                    </span>
                  )}
                  {ball.eventType === "four" && (
                    <span className="ml-2 rounded bg-surface-selected px-1.5 py-0.5 text-[10px] font-bold text-event-four">
                      FOUR
                    </span>
                  )}
                  {ball.eventType === "six" && (
                    <span className="ml-2 rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-white">
                      SIX
                    </span>
                  )}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  {ball.commentary}
                </p>
              </div>
            </li>
          ))}
        </ol>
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
    </div>
  );
}
