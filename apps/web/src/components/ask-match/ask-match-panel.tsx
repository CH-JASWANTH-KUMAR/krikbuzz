"use client";

import * as React from "react";
import { AlertCircle, Loader2, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient, ApiError } from "@/lib/api/client";
import { IS_DEMO_MODE } from "@/lib/config";
import { formatOvers, formatRunRate } from "@/lib/formatters/cricket";
import { ASK_SUGGESTED_QUESTIONS } from "@/lib/mocks/fixtures";
import type { MatchDetail } from "@/lib/mocks/types";

interface QaEntry {
  id: string;
  question: string;
  answer: string;
  statHighlight?: string;
  unsupported?: boolean;
}

function answerFromSampleMatch(match: MatchDetail, question: string): Omit<QaEntry, "id" | "question"> {
  const q = question.toLowerCase();
  const active = match.innings.find((i) => i.number === match.currentInnings);

  if (q.includes("top scorer") || q.includes("highest")) {
    const allBatters = match.innings.flatMap((inn) => inn.batting);
    const top = [...allBatters].sort((a, b) => b.runs - a.runs)[0];
    if (!top) return { answer: "No batting data is stored yet for this match.", unsupported: true };
    return {
      answer: `Based on stored sample data, ${top.name} is the top scorer with ${top.runs} runs off ${top.balls} balls (${top.fours} fours, ${top.sixes} sixes).`,
      statHighlight: `${top.name} · ${top.runs} (${top.balls})`,
    };
  }

  if (q.includes("run rate")) {
    if (!active) return { answer: "No innings data is available yet.", unsupported: true };
    const crr = formatRunRate(active.runs, active.legalBalls);
    return {
      answer: `In sample Innings ${active.number}, ${active.teamName} are scoring at ${crr} runs per over (${active.runs}/${active.wickets} in ${formatOvers(active.legalBalls)} ov).`,
      statHighlight: `CRR ${crr}`,
    };
  }

  if (q.includes("wicket")) {
    if (!active) return { answer: "No innings data is available yet.", unsupported: true };
    return {
      answer: `${active.wickets} wicket${active.wickets === 1 ? "" : "s"} have fallen in sample Innings ${active.number} for ${active.teamName}.`,
      statHighlight: `${active.wickets} wickets`,
    };
  }

  if (q.includes("bowling")) {
    if (!active || active.bowling.length === 0) {
      return { answer: "No bowling figures are stored yet.", unsupported: true };
    }
    const summary = active.bowling
      .map((b) => `${b.name} ${b.wickets}/${b.runs} (${formatOvers(b.legalBalls)} ov)`)
      .join(", ");
    return {
      answer: `Sample bowling figures for Innings ${active.number}: ${summary}.`,
    };
  }

  if (q.includes("previous over")) {
    const prev = match.recentBalls.filter((b) => b.overNumber === 16);
    if (prev.length === 0) {
      return { answer: "Previous over events are not available in this sample fixture.", unsupported: true };
    }
    const runs = prev.reduce((sum, b) => sum + b.runs, 0);
    const wickets = prev.filter((b) => b.isWicket).length;
    return {
      answer: `Over 16 yielded ${runs} run${runs === 1 ? "" : "s"} and ${wickets} wicket${wickets === 1 ? "" : "s"} in the sample sequence.`,
      statHighlight: `Over 16 · ${runs}/${wickets}`,
    };
  }

  return {
    answer:
      "I can only answer questions supported by stored match data. That detail is not available in the current sample fixture.",
    unsupported: true,
  };
}

export function AskMatchPanel({
  match,
  compact = false,
  useRealApi = !IS_DEMO_MODE,
}: {
  match: MatchDetail;
  compact?: boolean;
  useRealApi?: boolean;
}) {
  const [question, setQuestion] = React.useState("");
  const [entries, setEntries] = React.useState<QaEntry[]>([]);
  const [loading, setLoading] = React.useState(false);

  const submitQuestion = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || loading) return;
    setQuestion("");

    if (!useRealApi) {
      const response = answerFromSampleMatch(match, trimmed);
      setEntries((prev) => [
        ...prev,
        { id: `qa-${Date.now()}`, question: trimmed, ...response },
      ]);
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.askMatch(match.id, { question: trimmed });
      const unsupported = /insufficient stored match data/i.test(res.answer);
      setEntries((prev) => [
        ...prev,
        {
          id: `qa-${Date.now()}`,
          question: trimmed,
          answer: res.answer,
          unsupported,
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unable to reach Ask the Match API right now.";
      setEntries((prev) => [
        ...prev,
        {
          id: `qa-${Date.now()}`,
          question: trimmed,
          answer: msg,
          unsupported: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-label="Ask the Match AI assistant"
      className={
        compact
          ? "flex h-[540px] flex-col rounded-xl border border-border bg-card"
          : "flex min-h-[460px] flex-col rounded-xl border border-border bg-card"
      }
    >
      <div className="border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-accent" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-foreground">Ask the Match</h2>
        </div>
        <p className="mt-0.5 text-[11px] text-text-subtle">
          {useRealApi
            ? "Grounded strictly in stored match records"
            : "Demo preview · grounded in sample match records only"}
        </p>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        <div className="flex flex-wrap gap-2">
          {ASK_SUGGESTED_QUESTIONS.map((suggested) => (
            <button
              key={suggested}
              type="button"
              disabled={loading}
              onClick={() => void submitQuestion(suggested)}
              className="rounded-full border border-border bg-surface-raised px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-accent/60 hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              {suggested}
            </button>
          ))}
        </div>

        {entries.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">
            Pick a suggested question above or ask about the current score, batters, or bowling
            figures.
          </p>
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => (
              <div key={entry.id} className="space-y-2">
                <p className="ml-auto max-w-[85%] rounded-xl bg-surface-selected px-3.5 py-2 text-sm text-foreground">
                  {entry.question}
                </p>
                <div
                  className={
                    entry.unsupported
                      ? "max-w-[92%] rounded-xl border border-warning/35 bg-warning-surface px-3.5 py-2.5 text-sm text-foreground"
                      : "max-w-[92%] rounded-xl border border-border bg-surface-raised px-3.5 py-2.5 text-sm text-foreground"
                  }
                >
                  {entry.unsupported && (
                    <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-warning">
                      <AlertCircle className="size-3.5" aria-hidden="true" />
                      Insufficient stored data
                    </p>
                  )}
                  <p className="leading-relaxed">{entry.answer}</p>
                  {entry.statHighlight && (
                    <span className="mt-2 inline-block rounded-md bg-background/50 px-2 py-0.5 text-xs font-semibold text-accent tabular-stats">
                      {entry.statHighlight}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuestion(question);
        }}
        className="flex items-center gap-2 border-t border-border p-3"
      >
        <Input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about this match…"
          aria-label="Ask the Match question"
          className="h-11 border-input bg-background text-sm text-foreground placeholder:text-text-subtle focus-visible:ring-ring"
        />
        <Button
          type="submit"
          size="icon"
          disabled={!question.trim() || loading}
          className="size-11 shrink-0 bg-primary text-primary-foreground hover:bg-primary-hover"
          aria-label="Submit question"
        >
          {loading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-4" aria-hidden="true" />
          )}
        </Button>
      </form>
    </section>
  );
}
