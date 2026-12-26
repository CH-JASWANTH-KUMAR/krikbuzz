"use client";

import * as React from "react";
import { History, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MatchDetail } from "@/lib/mocks/types";

interface CatchUpStats {
  missedBalls: number;
  runs: number;
  wickets: number;
  fours: number;
  sixes: number;
  dotBalls: number;
  moments: Array<{ seq: number; overLabel: string; summary: string; type: "wicket" | "six" | "four" }>;
}

function getStorageKey(matchId: string) {
  return `krikbuzz_last_seen_${matchId}`;
}

export function SmartCatchUp({ match }: { match: MatchDetail }) {
  const [open, setOpen] = React.useState(false);
  const [lastSeenSeq, setLastSeenSeq] = React.useState<number | null>(null);

  const isProviderWithoutBbb =
    match.id !== "demo" && !match.isSampleData && match.recentBalls.length === 0;
  const latestSeq = match.latestSeq ?? 0;

  React.useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(getStorageKey(match.id));
        if (raw) {
          const parsed = Number(raw);
          if (Number.isInteger(parsed) && parsed >= 0) {
            setLastSeenSeq(parsed);
            return;
          }
        }
        // First visit: record a baseline slightly behind latest if demo has plenty of balls.
        const baseline = latestSeq > 6 ? latestSeq - 6 : 0;
        setLastSeenSeq(baseline);
      } catch {
        setLastSeenSeq(0);
      }
    });
    return () => {
      active = false;
    };
  }, [match.id, latestSeq]);

  const markCaughtUp = () => {
    try {
      window.localStorage.setItem(getStorageKey(match.id), String(latestSeq));
    } catch {
      // Ignore storage errors.
    }
    setLastSeenSeq(latestSeq);
    setOpen(false);
  };

  if (isProviderWithoutBbb) {
    return null;
  }

  if (lastSeenSeq === null || latestSeq <= lastSeenSeq) {
    return null;
  }

  const missed = match.recentBalls
    .filter((b) => b.seq > lastSeenSeq)
    .sort((a, b) => a.seq - b.seq);

  if (missed.length === 0) return null;

  const stats: CatchUpStats = {
    missedBalls: missed.length,
    runs: missed.reduce((s, b) => s + b.runs, 0),
    wickets: missed.filter((b) => b.isWicket).length,
    fours: missed.filter((b) => b.eventType === "four").length,
    sixes: missed.filter((b) => b.eventType === "six").length,
    dotBalls: missed.filter((b) => b.eventType === "dot").length,
    moments: missed
      .filter((b) => b.isWicket || b.eventType === "four" || b.eventType === "six")
      .slice(-8)
      .map((b) => ({
        seq: b.seq,
        overLabel: b.overLabel,
        type: b.isWicket ? "wicket" : b.eventType === "six" ? "six" : "four",
        summary: b.isWicket
          ? `WICKET: ${b.batter} out off ${b.bowler}`
          : b.eventType === "six"
            ? `SIX: ${b.batter} hits ${b.bowler} for 6`
            : `FOUR: ${b.batter} finds the fence off ${b.bowler}`,
      })),
  };

  return (
    <section
      aria-label="Smart Catch-up"
      className="rounded-lg border border-border bg-surface-secondary p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-card text-foreground">
            <History className="size-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold text-foreground">While you were away</p>
            <p className="text-xs text-secondary-foreground tabular-stats">
              {stats.missedBalls} {stats.missedBalls === 1 ? "delivery" : "deliveries"} since your
              last visit ({stats.runs} runs, {stats.wickets}{" "}
              {stats.wickets === 1 ? "wicket" : "wickets"}).
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? (
              <>
                <X className="size-3.5" aria-hidden="true" />
                Hide summary
              </>
            ) : (
              "Catch me up"
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={markCaughtUp}
            className="bg-primary text-primary-foreground hover:bg-primary-hover"
          >
            Mark caught up
          </Button>
        </div>
      </div>

      {open && (
        <div className="mt-4 space-y-4 border-t border-border pt-4">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {[
              { label: "Balls", val: stats.missedBalls },
              { label: "Runs", val: stats.runs },
              { label: "Wickets", val: stats.wickets },
              { label: "Fours", val: stats.fours },
              { label: "Sixes", val: stats.sixes },
              { label: "Dots", val: stats.dotBalls },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-md border border-border bg-card px-2.5 py-2 text-center"
              >
                <p className="text-[10px] font-medium text-muted-foreground uppercase">
                  {item.label}
                </p>
                <p className="font-score text-lg font-bold text-foreground tabular-stats">
                  {item.val}
                </p>
              </div>
            ))}
          </div>

          {stats.moments.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase">
                Key Moments
              </p>
              <ul className="space-y-1.5">
                {stats.moments.map((m) => (
                  <li
                    key={m.seq}
                    className="flex items-center gap-2.5 rounded-md border border-border bg-card px-3 py-2 text-xs"
                  >
                    <span className="font-mono text-[11px] font-semibold text-muted-foreground tabular-stats">
                      {m.overLabel}
                    </span>
                    <span
                      className={
                        m.type === "wicket"
                          ? "font-semibold text-danger"
                          : "font-medium text-foreground"
                      }
                    >
                      {m.summary}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
