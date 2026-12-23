"use client";

import * as React from "react";
import { apiClient, ApiError } from "@/lib/api/client";
import { buildMatchDetailFromApi } from "@/lib/api/mappers";
import type { ApiBallRecord, ApiChatRecord, ApiLeaderboardRow, ApiMatchRecord } from "@/lib/api/types";
import { IS_DEMO_MODE } from "@/lib/config";
import { useLiveMatch, type IncomingBallEvent } from "@/hooks/use-live-match";
import { getSampleMatchById } from "@/lib/mocks/fixtures";
import type { MatchDetail } from "@/lib/mocks/types";
import { useConnectionStatus } from "./app-providers";

interface LiveMatchContextValue {
  matchId: string;
  match: MatchDetail | null;
  balls: ApiBallRecord[];
  chatEvents: ApiChatRecord[];
  liveLeaderboard: ApiLeaderboardRow[] | null;
  isLoading: boolean;
  error: string | null;
  lastSeq: number;
  refetch: () => void;
}

const LiveMatchContext = React.createContext<LiveMatchContextValue | null>(null);

export function useLiveMatchContext(): LiveMatchContextValue {
  const ctx = React.useContext(LiveMatchContext);
  if (!ctx) throw new Error("useLiveMatchContext must be used inside LiveMatchProvider");
  return ctx;
}

function incomingToApiBall(ev: IncomingBallEvent): ApiBallRecord {
  return {
    id: `ws-${ev.matchId}-${ev.seq}`,
    matchId: ev.matchId,
    seq: ev.seq,
    inningsNumber: ev.innings,
    overNumber: ev.over,
    legalBallInOver: ev.ballInOver,
    isLegalDelivery: ev.isLegalDelivery,
    batterName: ev.batter,
    bowlerName: ev.bowler,
    runsBatter: ev.runsBatter,
    runsExtras: ev.runsExtras,
    totalRuns: ev.totalRuns,
    extraType:
      ev.extraType === "wide" ||
      ev.extraType === "no_ball" ||
      ev.extraType === "bye" ||
      ev.extraType === "leg_bye"
        ? ev.extraType
        : "none",
    isWicket: ev.isWicket,
    wicketType: ev.isWicket ? "out" : null,
    dismissedBatter: ev.isWicket ? ev.batter : null,
    commentary: ev.commentary,
    commentaryStatus: ev.commentary ? "ready" : "pending",
    createdAt: ev.timestamp,
  };
}

/**
 * Single managed WebSocket + persisted history provider for an active match.
 * - Demo mode (NEXT_PUBLIC_DEMO_MODE=true): serves sample fixtures and never fakes LIVE.
 * - Real mode (NEXT_PUBLIC_DEMO_MODE=false): fetches GET /api/matches & /api/matches/:id/balls,
 *   then streams ordered updates over a single `/ws?matchId=<id>&since=<seq>` connection.
 */
export function LiveMatchProvider({
  matchId,
  children,
}: {
  matchId: string;
  children: React.ReactNode;
}) {
  const { setPreviewStatus } = useConnectionStatus();
  const [apiMatch, setApiMatch] = React.useState<ApiMatchRecord | null>(null);
  const [balls, setBalls] = React.useState<ApiBallRecord[]>([]);
  const [chatEvents, setChatEvents] = React.useState<ApiChatRecord[]>([]);
  const [liveLeaderboard, setLiveLeaderboard] = React.useState<ApiLeaderboardRow[] | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(!IS_DEMO_MODE);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadTick, setReloadTick] = React.useState(0);

  const refetch = React.useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  React.useEffect(() => {
    if (IS_DEMO_MODE) return;
    let active = true;

    async function loadInitial() {
      try {
        const [{ matches }, { balls: initialBalls }] = await Promise.all([
          apiClient.getMatches(),
          apiClient.getMatchBalls(matchId, 0),
        ]);
        if (!active) return;
        const found = matches.find((m) => m.id === matchId) ?? null;
        if (!found) {
          setError(`Match "${matchId}" was not found on the server.`);
          setApiMatch(null);
        } else {
          setApiMatch(found);
          setBalls(initialBalls);
          setError(null);
        }
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Unable to reach the Krikbuzz API server. Verify NEXT_PUBLIC_API_URL.",
        );
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadInitial();
    return () => {
      active = false;
    };
  }, [matchId, reloadTick]);

  const handleBall = React.useCallback((ev: IncomingBallEvent) => {
    setBalls((prev) => {
      if (prev.some((b) => b.seq === ev.seq)) return prev;
      return [...prev, incomingToApiBall(ev)].sort((a, b) => a.seq - b.seq);
    });
  }, []);

  const handleChat = React.useCallback((raw: unknown) => {
    const msg = raw as Partial<ApiChatRecord> & { id?: string; text?: string };
    if (!msg.id || !msg.text) return;
    const chat: ApiChatRecord = {
      id: msg.id,
      matchId: msg.matchId ?? matchId,
      userId: msg.userId ?? "unknown",
      userName: msg.userName ?? "Fan",
      text: msg.text,
      createdAt: msg.createdAt ?? new Date().toISOString(),
    };
    setChatEvents((prev) => (prev.some((c) => c.id === chat.id) ? prev : [...prev, chat]));
  }, [matchId]);

  const handleLeaderboard = React.useCallback((raw: unknown) => {
    const payload = raw as { leaderboard?: ApiLeaderboardRow[] };
    if (Array.isArray(payload.leaderboard)) {
      setLiveLeaderboard(payload.leaderboard);
    }
  }, []);

  const latestLoadedSeq = balls.length > 0 ? (balls[balls.length - 1]?.seq ?? 0) : 0;

  const { status, lastSeq } = useLiveMatch({
    matchId,
    initialSeq: latestLoadedSeq,
    enabled: !IS_DEMO_MODE && Boolean(apiMatch),
    onBall: handleBall,
    onChat: handleChat,
    onLeaderboard: handleLeaderboard,
  });

  React.useEffect(() => {
    setPreviewStatus(IS_DEMO_MODE ? "preview" : status);
  }, [status, setPreviewStatus]);

  const match = React.useMemo<MatchDetail | null>(() => {
    if (IS_DEMO_MODE) return getSampleMatchById(matchId) ?? null;
    if (!apiMatch) return null;
    return buildMatchDetailFromApi(apiMatch, balls);
  }, [matchId, apiMatch, balls]);

  const value = React.useMemo<LiveMatchContextValue>(
    () => ({
      matchId,
      match,
      balls,
      chatEvents,
      liveLeaderboard,
      isLoading: IS_DEMO_MODE ? false : isLoading,
      error: IS_DEMO_MODE ? null : error,
      lastSeq: IS_DEMO_MODE ? (match?.latestSeq ?? 0) : Math.max(latestLoadedSeq, lastSeq),
      refetch,
    }),
    [matchId, match, balls, chatEvents, liveLeaderboard, isLoading, error, latestLoadedSeq, lastSeq, refetch],
  );

  return <LiveMatchContext.Provider value={value}>{children}</LiveMatchContext.Provider>;
}
