"use client";

import * as React from "react";
import { WifiOff } from "lucide-react";
import { AskMatchPanel } from "@/components/ask-match/ask-match-panel";
import { CommentaryFeed } from "@/components/commentary/commentary-feed";
import { FanZoneChat } from "@/components/fan-zone/fan-zone-chat";
import { LeaderboardTable } from "@/components/leaderboard/leaderboard-table";
import { PredictionsPanel } from "@/components/predictions/predictions-panel";
import { ScorecardView } from "@/components/scoreboard/scorecard-view";
import { MatchSectionSkeleton } from "@/components/states/view-states";
import { useChatHistory, useLeaderboard, useMyPredictions } from "@/hooks/use-krikbuzz-queries";
import { IS_DEMO_MODE } from "@/lib/config";
import { SAMPLE_CHAT_MESSAGES, SAMPLE_LEADERBOARD, SAMPLE_PREDICTIONS } from "@/lib/mocks/fixtures";
import { useAuth } from "@/providers/auth-provider";
import { useLiveMatchContext } from "@/providers/live-match-provider";
import type { MatchDetail } from "@/lib/mocks/types";

interface CachedScorecardSnapshot {
  savedAt: string;
  match: MatchDetail;
}

export function ScorecardClient() {
  const { match, matchId, isLoading } = useLiveMatchContext();
  const [isOffline, setIsOffline] = React.useState<boolean>(() =>
    typeof navigator !== "undefined" ? !navigator.onLine : false,
  );
  const storageKey = `krikbuzz_offline_scorecard_${matchId}`;
  const [cached, setCached] = React.useState<CachedScorecardSnapshot | null>(null);

  React.useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  React.useEffect(() => {
    let active = true;
    if (match) {
      const snap: CachedScorecardSnapshot = {
        savedAt: new Date().toISOString(),
        match,
      };
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(snap));
      } catch {
        // Ignore storage quota errors.
      }
      queueMicrotask(() => {
        if (active) setCached(snap);
      });
    } else {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as CachedScorecardSnapshot;
          queueMicrotask(() => {
            if (active) setCached(parsed);
          });
        }
      } catch {
        // Ignore malformed cache.
      }
    }
    return () => {
      active = false;
    };
  }, [match, storageKey]);

  if (match) {
    return (
      <div className="space-y-3">
        {isOffline && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center gap-2 rounded-md border border-warning/40 bg-warning-surface px-3 py-2 text-xs text-warning"
          >
            <WifiOff className="size-3.5 shrink-0" aria-hidden="true" />
            <span>
              Offline: showing cached scorecard
              {cached?.savedAt ? ` (last updated ${cached.savedAt.slice(11, 16)} UTC)` : ""}.
            </span>
          </div>
        )}
        <ScorecardView match={match} />
      </div>
    );
  }

  if (cached) {
    return (
      <div className="space-y-3">
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center gap-2 rounded-md border border-warning/40 bg-warning-surface px-3 py-2 text-xs text-warning"
        >
          <WifiOff className="size-3.5 shrink-0" aria-hidden="true" />
          <span>
            Offline snapshot: last updated {cached.savedAt.slice(11, 16)} UTC. Data will refresh
            when you reconnect.
          </span>
        </div>
        <ScorecardView match={cached.match} />
      </div>
    );
  }

  if (isLoading) return <MatchSectionSkeleton rows={6} />;
  return (
    <div
      role="status"
      className="rounded-lg border border-border bg-card p-6 text-center text-sm text-secondary-foreground"
    >
      No cached scorecard is available offline for this match yet. Open it while online once to
      save it for offline viewing.
    </div>
  );
}

export function CommentaryClient() {
  const { match, isLoading } = useLiveMatchContext();
  if (isLoading || !match) return <MatchSectionSkeleton rows={6} />;
  return (
    <CommentaryFeed
      balls={match.recentBalls}
      matchId={match.id}
      matchTitle={`${match.teamA.name} vs ${match.teamB.name}`}
    />
  );
}

export function PredictionsClient({ compact = false }: { compact?: boolean } = {}) {
  const { match, matchId, lockedOvers, isLoading } = useLiveMatchContext();
  const { token } = useAuth();
  const myPredictionsQuery = useMyPredictions(matchId, token);

  if (isLoading || !match) return <MatchSectionSkeleton rows={4} />;

  const activeInnings = match.innings.find((i) => i.number === match.currentInnings);
  const legalBalls = activeInnings?.legalBalls ?? 0;
  const targetInnings: 1 | 2 = match.currentInnings === 2 ? 2 : 1;
  // Next over that has NOT started yet: if 0 balls bowled, over 1 is open; once ball 1 of over N is bowled, over N+1 is open.
  const targetOver = legalBalls === 0 ? 1 : Math.floor((legalBalls - 1) / 6) + 2;
  const isTargetLocked = lockedOvers.has(`${targetInnings}:${targetOver}`);

  return (
    <PredictionsPanel
      predictions={
        IS_DEMO_MODE
          ? SAMPLE_PREDICTIONS.filter((p) => p.matchId === match.id || match.id === "demo")
          : []
      }
      matchId={match.id}
      targetInnings={targetInnings}
      targetOver={targetOver}
      isTargetLocked={isTargetLocked}
      serverPredictions={myPredictionsQuery.data?.predictions ?? []}
      lockedOvers={lockedOvers}
      isRealMode={!IS_DEMO_MODE}
      compact={compact}
    />
  );
}

export function LeaderboardClient() {
  const { matchId, liveLeaderboard, isLoading } = useLiveMatchContext();
  const query = useLeaderboard(matchId);

  if (IS_DEMO_MODE) {
    return <LeaderboardTable entries={SAMPLE_LEADERBOARD} isSample />;
  }

  if (isLoading || query.isLoading) {
    return <MatchSectionSkeleton rows={5} />;
  }

  const rows = liveLeaderboard ?? query.data?.leaderboard ?? [];
  return (
    <LeaderboardTable
      entries={rows.map((r) => ({
        ...r,
        rankDelta: 0,
      }))}
    />
  );
}

export function FanZoneClient({ compact = false }: { compact?: boolean }) {
  const { matchId, chatEvents, isLoading } = useLiveMatchContext();
  const query = useChatHistory(matchId);

  if (IS_DEMO_MODE) {
    return <FanZoneChat initialMessages={SAMPLE_CHAT_MESSAGES} compact={compact} />;
  }

  if (isLoading || query.isLoading) {
    return <MatchSectionSkeleton rows={5} />;
  }

  const history = (query.data?.messages ?? []).map((m) => ({
    id: m.id,
    userId: m.userId,
    userName: m.userName,
    text: m.text,
    timestamp: m.createdAt,
  }));

  const live = chatEvents.map((m) => ({
    id: m.id,
    userId: m.userId,
    userName: m.userName,
    text: m.text,
    timestamp: m.createdAt,
  }));

  return (
    <FanZoneChat
      matchId={matchId}
      initialMessages={history}
      liveMessages={live}
      isRealMode
      compact={compact}
    />
  );
}

export function AskMatchClient() {
  const { match, isLoading } = useLiveMatchContext();
  if (isLoading || !match) return <MatchSectionSkeleton rows={4} />;
  return <AskMatchPanel match={match} />;
}
