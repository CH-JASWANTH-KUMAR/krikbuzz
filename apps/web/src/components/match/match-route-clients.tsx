"use client";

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

export function ScorecardClient() {
  const { match, isLoading } = useLiveMatchContext();
  if (isLoading || !match) return <MatchSectionSkeleton rows={6} />;
  return <ScorecardView match={match} />;
}

export function CommentaryClient() {
  const { match, isLoading } = useLiveMatchContext();
  if (isLoading || !match) return <MatchSectionSkeleton rows={6} />;
  return <CommentaryFeed balls={match.recentBalls} />;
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
