"use client";

import * as React from "react";
import { AppIcon } from "@/components/icons";
import { AskMatchPanel } from "@/components/ask-match/ask-match-panel";
import { FanZoneClient } from "@/components/match/match-route-clients";
import { MatchHero } from "@/components/match/match-hero";
import { NotificationPreferences } from "@/components/profile/notification-preferences";
import { ConnectionIndicator } from "@/components/navigation/connection-indicator";
import { MatchTabs } from "@/components/navigation/match-tabs";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import { EmptyState, ErrorState, HeroSkeleton } from "@/components/states/view-states";
import { formatOvers } from "@/lib/formatters/cricket";
import { useLiveMatchContext } from "@/providers/live-match-provider";
import { cn } from "@/lib/utils";

export function MatchShell({
  matchId,
  children,
}: {
  matchId: string;
  children: React.ReactNode;
}) {
  const { match, isLoading, error, refetch } = useLiveMatchContext();
  const heroRef = React.useRef<HTMLElement | null>(null);
  const [showStickyStrip, setShowStickyStrip] = React.useState(false);
  const [railTab, setRailTab] = React.useState<"chat" | "ask">("chat");

  React.useEffect(() => {
    const el = heroRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setShowStickyStrip(!entry.isIntersecting);
      },
      { threshold: 0.05, rootMargin: "-56px 0px 0px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [match]);

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-4 pt-5 pb-24 sm:px-6 lg:px-8 md:pb-12">
        <HeroSkeleton />
        <MatchTabs matchId={matchId} />
        <div className="pt-1">{children}</div>
        <MobileBottomNav matchId={matchId} />
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="mx-auto w-full max-w-[1200px] flex-1 space-y-4 px-4 pt-6 pb-24 sm:px-6">
        {error ? (
          <ErrorState title="Match unavailable" description={error} onRetry={refetch} />
        ) : (
          <EmptyState
            title="Match not found"
            description={`No match with ID "${matchId}" was found.`}
          />
        )}
        <MobileBottomNav matchId="demo" />
      </div>
    );
  }

  const activeInnings = match.innings.find((i) => i.number === match.currentInnings);

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-5 pb-24 sm:px-6 lg:px-8 md:pb-12">
      {showStickyStrip && activeInnings && (
        <div
          aria-live="polite"
          className="fixed inset-x-0 top-14 z-30 flex items-center justify-between gap-2 border-b border-border bg-navigation px-4 py-2 md:hidden"
        >
          <div className="flex items-baseline gap-2 tabular-stats">
            <span className="font-score text-base font-bold text-foreground">
              {activeInnings.teamCode} {activeInnings.runs}/{activeInnings.wickets}
            </span>
            <span className="text-xs text-muted-foreground">
              ({formatOvers(activeInnings.legalBalls)} ov)
            </span>
          </div>
          <ConnectionIndicator compact />
        </div>
      )}

      <div className="grid gap-6 min-[1280px]:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <MatchHero match={match} heroRef={heroRef} />
          {match.id === "demo" && <NotificationPreferences matchId="demo" compact />}
          <MatchTabs matchId={match.id} />
          <div className="pt-1">{children}</div>
        </div>

        <aside
          aria-label="Match discussion and AI assistant"
          className="hidden min-[1280px]:block"
        >
          <div className="sticky top-[4.5rem] space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-card p-1">
              <button
                type="button"
                onClick={() => setRailTab("chat")}
                className={cn(
                  "inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  railTab === "chat"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-surface-secondary hover:text-foreground",
                )}
              >
                <AppIcon name="message" size={14} />
                Fan Zone
              </button>
              <button
                type="button"
                onClick={() => setRailTab("ask")}
                className={cn(
                  "inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  railTab === "ask"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-surface-secondary hover:text-foreground",
                )}
              >
                <AppIcon name="sparkles" size={14} />
                Ask Match
              </button>
            </div>

            {railTab === "chat" ? (
              <FanZoneClient compact />
            ) : (
              <AskMatchPanel match={match} compact />
            )}
          </div>
        </aside>
      </div>

      <MobileBottomNav matchId={match.id} />
    </div>
  );
}
