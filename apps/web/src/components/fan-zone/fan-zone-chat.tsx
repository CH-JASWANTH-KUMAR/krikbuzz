"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ArrowDown, Loader2, LogIn, Send } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useSendChat } from "@/hooks/use-krikbuzz-queries";
import { ApiError } from "@/lib/api/client";
import { formatShortTime } from "@/lib/formatters/cricket";
import { useAuth } from "@/providers/auth-provider";
import type { ChatMessageItem } from "@/lib/mocks/types";

function mergeMessagesById(...groups: ChatMessageItem[][]): ChatMessageItem[] {
  const seen = new Set<string>();
  const result: ChatMessageItem[] = [];
  for (const group of groups) {
    for (const msg of group) {
      if (seen.has(msg.id)) continue;
      seen.add(msg.id);
      result.push(msg);
    }
  }
  return result;
}

const QUICK_REACTIONS = [
  { id: "love", emoji: "❤️", label: "Love reaction" },
  { id: "fire", emoji: "🔥", label: "Fire reaction" },
  { id: "clap", emoji: "👏", label: "Clap reaction" },
  { id: "wow", emoji: "😮", label: "Wow reaction" },
  { id: "laugh", emoji: "😂", label: "Laugh reaction" },
  { id: "perfect", emoji: "💯", label: "Perfect reaction" },
] as const;

export function FanZoneChat({
  initialMessages,
  liveMessages = [],
  matchId,
  isRealMode = false,
  compact = false,
}: {
  initialMessages: ChatMessageItem[];
  liveMessages?: ChatMessageItem[];
  matchId?: string;
  isRealMode?: boolean;
  compact?: boolean;
}) {
  const { isAuthenticated, token, logout } = useAuth();
  const sendMutation = useSendChat(matchId ?? "", token);

  const [localMessages, setLocalMessages] = React.useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = React.useState("");
  const [burstReactions, setBurstReactions] = React.useState<
    Array<{ id: string; emoji: string }>
  >([]);
  const reactionSeqRef = React.useRef(1);
  const [feedback, setFeedback] = React.useState<{
    tone: "moderation" | "ratelimit" | "unavailable" | "auth" | "network";
    text: string;
  } | null>(null);
  const [showJump, setShowJump] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  const sendTimesRef = React.useRef<number[]>([]);

  const messages = React.useMemo(
    () => mergeMessagesById(initialMessages, liveMessages, localMessages),
    [initialMessages, liveMessages, localMessages],
  );

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowJump(distanceFromBottom > 80);
  };

  const scrollToLatest = () => {
    const el = scrollRef.current;
    if (!el) return;
    if (typeof el.scrollTo === "function") {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;

    if (!isRealMode) {
      // Preview rate-limit demonstration (5 msgs / 10s) matching Round 2 contract.
      const now = Date.now();
      sendTimesRef.current = sendTimesRef.current.filter((t) => now - t < 10_000);
      if (sendTimesRef.current.length >= 5) {
        setFeedback({
          tone: "ratelimit",
          text: "Rate limit preview (HTTP 429): max 5 messages per 10 seconds.",
        });
        return;
      }

      // Preview moderation check keeping draft intact on HTTP 422.
      if (/\b(abuse|idiot|stupid)\b/i.test(trimmed)) {
        setFeedback({
          tone: "moderation",
          text: "Moderation preview (HTTP 422): message was not posted. Edit your draft to retry.",
        });
        return;
      }

      setFeedback(null);
      sendTimesRef.current.push(now);
      const next: ChatMessageItem = {
        id: `local-${now}`,
        userId: "u-self",
        userName: "You (Local Preview)",
        text: trimmed,
        timestamp: new Date(now).toISOString(),
        isLocalPreview: true,
      };
      setLocalMessages((prev) => [...prev, next]);
      setDraft("");

      if (!showJump) {
        requestAnimationFrame(scrollToLatest);
      }
      return;
    }

    if (!matchId || !isAuthenticated || !token) {
      setFeedback({
        tone: "auth",
        text: "Please sign in to post in Fan Zone.",
      });
      return;
    }

    if (sendMutation.isPending) return;

    setFeedback(null);
    try {
      const res = await sendMutation.mutateAsync({ text: trimmed });
      const accepted: ChatMessageItem = {
        id: res.message.id,
        userId: res.message.userId,
        userName: res.message.userName,
        text: res.message.text,
        timestamp: res.message.createdAt,
      };
      setLocalMessages((prev) =>
        prev.some((m) => m.id === accepted.id) ? prev : [...prev, accepted],
      );
      setDraft("");
      if (!showJump) {
        requestAnimationFrame(scrollToLatest);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 422) {
          setFeedback({
            tone: "moderation",
            text: err.message || "Message rejected by moderation. Edit your draft to retry.",
          });
        } else if (err.status === 429) {
          setFeedback({
            tone: "ratelimit",
            text: err.message || "Rate limit reached (max 5 messages per 10 seconds). Please wait.",
          });
        } else if (err.status === 503) {
          setFeedback({
            tone: "unavailable",
            text:
              err.message ||
              "Chat moderation is temporarily unavailable. Messages cannot be sent safely right now — your draft has been kept.",
          });
        } else if (err.status === 401) {
          logout();
          setFeedback({
            tone: "auth",
            text:
              err.code === "AUTH_SESSION_INVALID"
                ? "Your session is no longer valid. Please sign in again to send your draft."
                : "Your session expired. Please sign in again to send messages.",
          });
        } else {
          setFeedback({
            tone: "network",
            text: err.message || "Could not send message. Your draft has been kept.",
          });
        }
      } else {
        setFeedback({
          tone: "network",
          text: "Network error — message was not sent. Your draft has been kept for retry.",
        });
      }
    }
  };

  const sendReaction = (reaction: (typeof QUICK_REACTIONS)[number]) => {
    const id = `rx-${reactionSeqRef.current++}`;
    setBurstReactions((prev) => [...prev.slice(-7), { id, emoji: reaction.emoji }]);
    setTimeout(() => {
      setBurstReactions((prev) => prev.filter((item) => item.id !== id));
    }, 1200);

    if (isRealMode && matchId && isAuthenticated && token) {
      const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      void fetch(`${baseUrl}/api/matches/${encodeURIComponent(matchId)}/reactions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reaction: reaction.id }),
      }).catch(() => {});
    }
  };

  return (
    <section
      aria-label="Fan Zone chat"
      className={
        compact
          ? "flex h-[540px] flex-col rounded-xl border border-border bg-card"
          : "flex h-[calc(100dvh-16rem)] min-h-[420px] max-h-[680px] flex-col rounded-xl border border-border bg-card"
      }
    >
      <div className="flex items-center justify-between border-b border-border bg-surface-raised/60 px-4 py-3">
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/chat-bubble-dynamic-color.png"
            alt=""
            aria-hidden="true"
            className="size-7 shrink-0 object-contain"
          />
          <div>
            <h2 className="text-sm font-semibold text-foreground">Fan Zone</h2>
            <p className="text-[11px] text-text-subtle">
              {isRealMode ? "Live moderated chat · persisted" : "Preview mode · local messages only"}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-background/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground tabular-stats">
          5 msgs / 10s
        </span>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="h-full space-y-3 overflow-y-auto px-4 py-3"
        >
          {messages.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Start the conversation for this match.
            </p>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className="flex items-start gap-2.5">
                <Avatar className="mt-0.5 size-7 shrink-0 border border-border">
                  <AvatarFallback className="bg-surface-raised text-[10px] font-semibold text-foreground">
                    {msg.userName
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() ?? "")
                      .join("")}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs font-semibold text-foreground">{msg.userName}</span>
                    <span className="text-[11px] text-text-subtle tabular-stats">
                      {formatShortTime(msg.timestamp)}
                    </span>
                    {msg.isLocalPreview && (
                      <span className="rounded bg-warning-surface px-1.5 py-0.5 text-[10px] font-medium text-warning">
                        Local
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 break-words text-sm text-muted-foreground">{msg.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {showJump && (
          <Button
            type="button"
            size="sm"
            onClick={scrollToLatest}
            className="absolute right-3 bottom-3 rounded-full bg-primary text-xs text-primary-foreground shadow-lg hover:bg-primary-hover"
          >
            <ArrowDown className="size-3.5" aria-hidden="true" />
            Jump to latest
          </Button>
        )}
      </div>

      <form onSubmit={(e) => void handleSend(e)} className="border-t border-border p-3">
        {isRealMode && !isAuthenticated && (
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-raised px-3 py-2 text-xs text-muted-foreground">
            <span>Sign in to join the live Fan Zone.</span>
            <Link
              href="/login"
              className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
            >
              <LogIn className="size-3.5" aria-hidden="true" />
              Sign in
            </Link>
          </div>
        )}
        {feedback && (
          <div
            role="alert"
            className="mb-2 flex items-start gap-2 rounded-lg border border-danger/35 bg-danger-surface px-3 py-2 text-xs text-foreground"
          >
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-danger" aria-hidden="true" />
            <span>{feedback.text}</span>
          </div>
        )}
        {/* Ephemeral quick reactions — completely separate from chat_messages & composer */}
        <div
          aria-label="Quick reactions"
          className="relative mb-2 flex items-center justify-between gap-1 border-b border-border/70 pb-2"
        >
          <div className="flex flex-wrap items-center gap-1">
            {QUICK_REACTIONS.map((rx) => (
              <button
                key={rx.id}
                type="button"
                onClick={() => sendReaction(rx)}
                aria-label={rx.label}
                title={rx.label}
                className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-surface-secondary text-sm transition-transform hover:scale-110 hover:bg-surface-hover active:scale-95 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span aria-hidden="true">{rx.emoji}</span>
              </button>
            ))}
          </div>
          {burstReactions.length > 0 && (
            <div
              aria-live="polite"
              className="pointer-events-none flex items-center gap-1 pr-1"
            >
              {burstReactions.map((item) => (
                <span
                  key={item.id}
                  className="inline-block animate-bounce text-base motion-reduce:animate-none"
                >
                  {item.emoji}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="flex items-end gap-2">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSend(e);
              }
            }}
            placeholder={
              isRealMode
                ? isAuthenticated
                  ? "Share a reaction…"
                  : "Sign in to chat…"
                : "Share a reaction (preview only)…"
            }
            disabled={isRealMode && (!isAuthenticated || sendMutation.isPending)}
            aria-label="Chat message"
            rows={1}
            className="min-h-[44px] resize-none border-input bg-background text-sm text-foreground placeholder:text-text-subtle focus-visible:ring-ring disabled:opacity-60"
          />
          <Button
            type="submit"
            size="icon"
            disabled={
              !draft.trim() || sendMutation.isPending || (isRealMode && !isAuthenticated)
            }
            className="size-11 shrink-0 bg-primary text-primary-foreground hover:bg-primary-hover"
            aria-label={sendMutation.isPending ? "Sending message" : "Send message"}
          >
            {sendMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="size-4" aria-hidden="true" />
            )}
          </Button>
        </div>
      </form>
    </section>
  );
}
