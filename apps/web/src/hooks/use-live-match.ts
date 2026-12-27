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
  cycleNumber?: number;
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

export interface IncomingCommentaryEvent {
  type: "commentary";
  matchId: string;
  seq: number;
  commentary: string;
  source?: "gemini" | "deterministic_fallback";
  isProvisional?: boolean;
}

export interface IncomingPredictionLockEvent {
  type: "prediction.lock";
  matchId: string;
  innings: number;
  over: number;
}

export interface IncomingWsErrorEvent {
  type: "error";
  code?: string;
  message?: string;
}

/**
 * Pure duplicate/out-of-order sequence filter.
 * Accepts an event strictly when its integer `seq` is greater than `lastSeq`.
 */
export function shouldAcceptBallSequence(lastSeq: number, incomingSeq: number): boolean {
  return Number.isInteger(incomingSeq) && incomingSeq > lastSeq;
}

/**
 * Computes jittered exponential backoff in [0.5 * base, 1.0 * base] capped at 15s
 * to prevent synchronized reconnect storms when a WebSocket gateway restarts.
 */
export function computeReconnectDelayMs(attempt: number, random: () => number = Math.random): number {
  const base = Math.min(1000 * 2 ** Math.max(0, attempt), 15_000);
  const clampedRandom = Math.max(0, Math.min(1, random()));
  return Math.round(base * (0.5 + 0.5 * clampedRandom));
}

export function useLiveMatch({
  matchId,
  initialSeq = 0,
  onBall,
  onCommentary,
  onChat,
  onPredictionLock,
  onLeaderboard,
  onError,
  enabled = !IS_DEMO_MODE,
}: {
  matchId: string;
  initialSeq?: number;
  onBall?: (event: IncomingBallEvent) => void;
  onCommentary?: (event: IncomingCommentaryEvent) => void;
  onChat?: (event: unknown) => void;
  onPredictionLock?: (event: IncomingPredictionLockEvent) => void;
  onLeaderboard?: (event: unknown) => void;
  onError?: (event: IncomingWsErrorEvent) => void;
  enabled?: boolean;
}) {
  const [status, setStatus] = React.useState<LiveConnectionState>(
    enabled ? "connecting" : "preview",
  );
  const [lastSeq, setLastSeq] = React.useState<number>(initialSeq);
  const lastSeqRef = React.useRef<number>(initialSeq);
  const retryAttemptRef = React.useRef<number>(0);

  React.useEffect(() => {
    if (initialSeq > lastSeqRef.current) {
      lastSeqRef.current = initialSeq;
    }
  }, [initialSeq]);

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
          const parsed = JSON.parse(String(msg.data)) as {
            type?: string;
            seq?: number;
            matchId?: string;
            commentary?: unknown;
            innings?: unknown;
            over?: unknown;
          };
          if (parsed.type === "ball" && typeof parsed.seq === "number") {
            if (!shouldAcceptBallSequence(lastSeqRef.current, parsed.seq)) return;
            lastSeqRef.current = parsed.seq;
            setLastSeq(parsed.seq);
            setStatus("live");
            onBall?.(parsed as IncomingBallEvent);
            return;
          }
          // Non-ball events must NEVER advance lastSeqRef.
          if (
            parsed.type === "commentary" &&
            typeof parsed.seq === "number" &&
            typeof parsed.commentary === "string"
          ) {
            onCommentary?.(parsed as IncomingCommentaryEvent);
            return;
          }
          if (parsed.type === "chat") {
            onChat?.(parsed);
            return;
          }
          if (
            parsed.type === "prediction.lock" &&
            typeof parsed.innings === "number" &&
            typeof parsed.over === "number"
          ) {
            onPredictionLock?.(parsed as IncomingPredictionLockEvent);
            return;
          }
          if (parsed.type === "leaderboard") {
            onLeaderboard?.(parsed);
            return;
          }
          if (parsed.type === "error") {
            onError?.(parsed as IncomingWsErrorEvent);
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
        const delayMs = computeReconnectDelayMs(attempt);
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
  }, [matchId, enabled, onBall, onCommentary, onChat, onPredictionLock, onLeaderboard, onError]);

  return { status: enabled ? status : "preview", lastSeq };
}
