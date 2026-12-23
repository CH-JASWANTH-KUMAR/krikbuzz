"use client";

import * as React from "react";
import { apiClient } from "@/lib/api/client";
import { IS_DEMO_MODE } from "@/lib/config";

export type LiveConnectionState =
  | "preview"
  | "connecting"
  | "live"
  | "reconnecting"
  | "syncing"
  | "offline"
  | "error";

export interface IncomingBallEvent {
  type: "ball";
  seq: number;
  matchId: string;
  innings: number;
  over: number;
  ballInOver: number;
  isLegalDelivery: boolean;
  batter: string;
  bowler: string;
  runsBatter: number;
  runsExtras: number;
  totalRuns: number;
  extraType: string;
  isWicket: boolean;
  commentary: string | null;
  timestamp: string;
}

/**
 * Pure duplicate/out-of-order sequence filter.
 * Accepts an event strictly when its integer `seq` is greater than `lastSeq`.
 */
export function shouldAcceptBallSequence(lastSeq: number, incomingSeq: number): boolean {
  return Number.isInteger(incomingSeq) && incomingSeq > lastSeq;
}

export function useLiveMatch({
  matchId,
  initialSeq = 0,
  onBall,
  onChat,
  onLeaderboard,
  enabled = !IS_DEMO_MODE,
}: {
  matchId: string;
  initialSeq?: number;
  onBall?: (event: IncomingBallEvent) => void;
  onChat?: (event: unknown) => void;
  onLeaderboard?: (event: unknown) => void;
  enabled?: boolean;
}) {
  const [status, setStatus] = React.useState<LiveConnectionState>(
    enabled ? "connecting" : "preview",
  );
  const [lastSeq, setLastSeq] = React.useState<number>(initialSeq);
  const lastSeqRef = React.useRef<number>(initialSeq);
  const retryAttemptRef = React.useRef<number>(0);

  React.useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let socket: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (cancelled) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setStatus("offline");
        return;
      }

      setStatus(retryAttemptRef.current > 0 ? "reconnecting" : "connecting");
      const url = apiClient.buildWebSocketUrl(matchId, lastSeqRef.current);
      socket = new WebSocket(url);

      socket.onopen = () => {
        if (cancelled) return;
        retryAttemptRef.current = 0;
        setStatus("live");
      };

      socket.onmessage = (msg) => {
        if (cancelled) return;
        try {
          const parsed = JSON.parse(String(msg.data)) as { type?: string; seq?: number };
          if (parsed.type === "ball" && typeof parsed.seq === "number") {
            if (!shouldAcceptBallSequence(lastSeqRef.current, parsed.seq)) return;
            lastSeqRef.current = parsed.seq;
            setLastSeq(parsed.seq);
            setStatus("live");
            onBall?.(parsed as IncomingBallEvent);
            return;
          }
          if (parsed.type === "chat") {
            onChat?.(parsed);
            return;
          }
          if (parsed.type === "leaderboard") {
            onLeaderboard?.(parsed);
          }
        } catch {
          // Ignore malformed frames safely
        }
      };

      socket.onerror = () => {
        if (cancelled) return;
        setStatus("error");
      };

      socket.onclose = () => {
        if (cancelled) return;
        const attempt = retryAttemptRef.current;
        retryAttemptRef.current = Math.min(attempt + 1, 5);
        const delayMs = Math.min(1000 * 2 ** attempt, 15_000);
        setStatus("reconnecting");
        retryTimer = setTimeout(connect, delayMs);
      };
    };

    const handleOnline = () => {
      retryAttemptRef.current = 0;
      connect();
    };
    const handleOffline = () => {
      setStatus("offline");
      socket?.close();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    connect();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      socket?.close();
    };
  }, [matchId, enabled, onBall, onChat, onLeaderboard]);

  return { status: enabled ? status : "preview", lastSeq };
}
