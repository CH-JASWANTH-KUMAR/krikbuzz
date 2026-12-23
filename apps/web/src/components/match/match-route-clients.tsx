"use client";

import { AskMatchPanel } from "@/components/ask-match/ask-match-panel";
import { CommentaryFeed } from "@/components/commentary/commentary-feed";
import { FanZoneChat } from "@/components/fan-zone/fan-zone-chat";
import { LeaderboardTable } from "@/components/leaderboard/leaderboard-table";
import { PredictionsPanel } from "@/components/predictions/predictions-panel";
import { ScorecardView } from "@/components/scoreboard/scorecard-view";
import { MatchSectionSkeleton } from "@/components/states/view-states";
import { IS_DEMO_MODE } from "@/lib/config";
import { useChatHistory, useLeaderboard } from "@/hooks/use-krikbuzz-queries";
import { SAMPLE_CHAT_MESSAGES, SAMPLE_LEADERBOARD, SAMPLE_PREDICTIONS } from "@/lib/mocks/fixtures";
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

export function PredictionsClient() {
  const { match, isLoading } = useLiveMatchContext();
  if (isLoading || !match) return <MatchSectionSkeleton rows={4} />;
  return (
    <PredictionsPanel
      predictions={
        IS_DEMO_MODE
          ? SAMPLE_PREDICTIONS.filter((p) => p.matchId === match.id || match.id === "demo")
          : []
      }
    />
  );
}

export function LeaderboardClient() {
  const { matchId, liveLeaderboard, isLoading } = useLiveMatchContext();
  const query = useLeaderboard(matchId);

  if (IS_DEMO_MODE) {
    return <LeaderboardTable entries={SAMPLE_LEADERBOARD} />;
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

export function FanZoneClient() {
  const { matchId, chatEvents, isLoading } = useLiveMatchContext();
  const query = useChatHistory(matchId);

  if (IS_DEMO_MODE) {
    return <FanZoneChat initialMessages={SAMPLE_CHAT_MESSAGES} />;
  }

  if (isLoading || query.isLoading) {
    return <MatchSectionSkeleton rows={5} />;
  }

  const history = query.data?.messages ?? [];
  const merged = [...history];
  for (const ev of chatEvents) {
    if (!merged.some((m) => m.id === ev.id)) merged.push(ev);
  }

  return (
    <FanZoneChat
      initialMessages={merged.map((m) => ({
        id: m.id,
        userId: m.userId,
        userName: m.userName,
        text: m.text,
        timestamp: m.createdAt,
      }))}
    />
  );
}

export function AskMatchClient() {
  const { match, isLoading } = useLiveMatchContext();
  if (isLoading || !match) return <MatchSectionSkeleton rows={4} />;
  return <AskMatchPanel match={match} />;
}
