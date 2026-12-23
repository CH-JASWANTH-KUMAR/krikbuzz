"use client";

import * as React from "react";
import { AlertTriangle, ArrowDown, Send } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatShortTime } from "@/lib/formatters/cricket";
import type { ChatMessageItem } from "@/lib/mocks/types";

export function FanZoneChat({
  initialMessages,
  compact = false,
}: {
  initialMessages: ChatMessageItem[];
  compact?: boolean;
}) {
  const [messages, setMessages] = React.useState<ChatMessageItem[]>(initialMessages);
  const [draft, setDraft] = React.useState("");
  const [feedback, setFeedback] = React.useState<{
    tone: "moderation" | "ratelimit";
    text: string;
  } | null>(null);
  const [showJump, setShowJump] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  const sendTimesRef = React.useRef<number[]>([]);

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

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;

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
    setMessages((prev) => [...prev, next]);
    setDraft("");

    if (!showJump) {
      requestAnimationFrame(scrollToLatest);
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
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Fan Zone</h2>
          <p className="text-[11px] text-text-subtle">Preview mode · local messages only</p>
        </div>
        <span className="text-[11px] font-medium text-muted-foreground">5 msgs / 10s</span>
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

      <form onSubmit={handleSend} className="border-t border-border p-3">
        {feedback && (
          <div
            role="alert"
            className="mb-2 flex items-start gap-2 rounded-lg border border-danger/35 bg-danger-surface px-3 py-2 text-xs text-foreground"
          >
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-danger" aria-hidden="true" />
            <span>{feedback.text}</span>
          </div>
        )}
        <div className="flex items-end gap-2">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend(e);
              }
            }}
            placeholder="Share a reaction (preview only)…"
            aria-label="Chat message"
            rows={1}
            className="min-h-[44px] resize-none border-input bg-background text-sm text-foreground placeholder:text-text-subtle focus-visible:ring-ring"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!draft.trim()}
            className="size-11 shrink-0 bg-primary text-primary-foreground hover:bg-primary-hover"
            aria-label="Send message"
          >
            <Send className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </form>
    </section>
  );
}
