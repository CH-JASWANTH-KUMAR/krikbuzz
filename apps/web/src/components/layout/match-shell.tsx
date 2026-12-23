"use client";

import * as React from "react";
import { MessageSquare, Sparkles } from "lucide-react";
import { AskMatchPanel } from "@/components/ask-match/ask-match-panel";
import { FanZoneChat } from "@/components/fan-zone/fan-zone-chat";
import { MatchHero } from "@/components/match/match-hero";
import { ConnectionIndicator } from "@/components/navigation/connection-indicator";
import { MatchTabs } from "@/components/navigation/match-tabs";
import { MobileBottomNav } from "@/components/navigation/mobile-bottom-nav";
import { formatOvers } from "@/lib/formatters/cricket";
import { SAMPLE_CHAT_MESSAGES } from "@/lib/mocks/fixtures";
import type { MatchDetail } from "@/lib/mocks/types";
import { cn } from "@/lib/utils";

export function MatchShell({
  match,
  children,
}: {
  match: MatchDetail;
  children: React.ReactNode;
}) {
  const heroRef = React.useRef<HTMLElement | null>(null);
  const [showStickyStrip, setShowStickyStrip] = React.useState(false);
  const [railTab, setRailTab] = React.useState<"chat" | "ask">("chat");

  const activeInnings = match.innings.find((i) => i.number === match.currentInnings);

  React.useEffect(() => {
    const el = heroRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) {
          setShowStickyStrip(!entry.isIntersecting);
        }
      },
      { threshold: 0.05, rootMargin: "-56px 0px 0px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="mx-auto w-full max-w-[1600px] flex-1 px-4 pt-4 pb-24 sm:px-6 md:pb-10">
      {/* Sticky mobile score strip — shown ONLY once main hero scrolls out of view */}
      {showStickyStrip && activeInnings && (
        <div
          aria-live="polite"
          className="fixed inset-x-0 top-14 z-30 flex items-center justify-between gap-2 border-b border-border bg-card/95 px-4 py-2 backdrop-blur-md md:hidden"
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

      <div className="grid gap-6 min-[1440px]:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <MatchHero match={match} heroRef={heroRef} />
          <MatchTabs matchId={match.id} />
          <div className="pt-1">{children}</div>
        </div>

        {/* Contextual side rail strictly at 1440px+ so 1280px laptop stays spacious */}
        <aside
          aria-label="Match discussion and AI assistant"
          className="hidden min-[1440px]:block"
        >
          <div className="sticky top-[4.5rem] space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-card p-1">
              <button
                type="button"
                onClick={() => setRailTab("chat")}
                className={cn(
                  "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  railTab === "chat"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-surface-raised hover:text-foreground",
                )}
              >
                <MessageSquare className="size-3.5" aria-hidden="true" />
                Fan Zone
              </button>
              <button
                type="button"
                onClick={() => setRailTab("ask")}
                className={cn(
                  "inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  railTab === "ask"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-surface-raised hover:text-foreground",
                )}
              >
                <Sparkles className="size-3.5" aria-hidden="true" />
                Ask Match
              </button>
            </div>

            {railTab === "chat" ? (
              <FanZoneChat initialMessages={SAMPLE_CHAT_MESSAGES} compact />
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
