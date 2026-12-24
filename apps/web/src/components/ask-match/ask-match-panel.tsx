"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2, Send, Sparkles } from "lucide-react";
import { FadeContent } from "@/components/react-bits/fade-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient, ApiError } from "@/lib/api/client";
import { IS_DEMO_MODE } from "@/lib/config";
import { formatOvers, formatRunRate } from "@/lib/formatters/cricket";
import type { MatchDetail } from "@/lib/mocks/types";

interface QaEntry {
  id: string;
  question: string;
  answer: string;
  statHighlight?: string;
  source?: "gemini" | "deterministic_fallback" | "refusal";
  grounded?: boolean;
  unsupported?: boolean;
}

function getSuggestedQuestions(match: MatchDetail): string[] {
  const isProviderWithoutBbb =
    match.id !== "demo" && !match.isSampleData && match.recentBalls.length === 0;

  if (isProviderWithoutBbb) {
    return [
      "What's the current score?",
      "What's the current run rate?",
      "How many wickets have fallen?",
      "Which team is batting?",
      "What was the toss decision?",
      "Where is this match being played?",
    ];
  }

  return [
    "Who is the top scorer?",
    "What's the current run rate?",
    "How many wickets have fallen?",
    "What happened in the previous over?",
    "What was the toss decision?",
  ];
}

function answerFromSampleMatch(
  match: MatchDetail,
  question: string,
): Omit<QaEntry, "id" | "question"> {
  const q = question.toLowerCase();
  const active = match.innings.find((i) => i.number === match.currentInnings);

  if (q.includes("top scorer") || q.includes("highest")) {
    const allBatters = match.innings.flatMap((inn) => inn.batting);
    const top = [...allBatters].sort((a, b) => b.runs - a.runs)[0];
    if (!top) return { answer: "No batting data is stored yet for this match.", unsupported: true, grounded: false };
    return {
      answer: `Based on stored sample data, ${top.name} is the top scorer with ${top.runs} runs off ${top.balls} balls (${top.fours} fours, ${top.sixes} sixes).`,
      statHighlight: `${top.name} · ${top.runs} (${top.balls})`,
      source: "deterministic_fallback",
      grounded: true,
    };
  }

  if (q.includes("run rate")) {
    if (!active) return { answer: "No innings data is available yet.", unsupported: true, grounded: false };
    const crr = formatRunRate(active.runs, active.legalBalls);
    return {
      answer: `In sample Innings ${active.number}, ${active.teamName} are scoring at ${crr} runs per over (${active.runs}/${active.wickets} in ${formatOvers(active.legalBalls)} ov).`,
      statHighlight: `CRR ${crr}`,
      source: "deterministic_fallback",
      grounded: true,
    };
  }

  if (q.includes("wicket")) {
    if (!active) return { answer: "No innings data is available yet.", unsupported: true, grounded: false };
    return {
      answer: `${active.wickets} wicket${active.wickets === 1 ? "" : "s"} have fallen in sample Innings ${active.number} for ${active.teamName}.`,
      statHighlight: `${active.wickets} wickets`,
      source: "deterministic_fallback",
      grounded: true,
    };
  }

  if (q.includes("toss")) {
    return {
      answer: match.tossSummary || "Toss details are not available for this fixture.",
      source: "deterministic_fallback",
      grounded: Boolean(match.tossSummary),
    };
  }

  if (q.includes("bowling")) {
    if (!active || active.bowling.length === 0) {
      return { answer: "No bowling figures are stored yet.", unsupported: true, grounded: false };
    }
    const summary = active.bowling
      .map((b) => `${b.name} ${b.wickets}/${b.runs} (${formatOvers(b.legalBalls)} ov)`)
      .join(", ");
    return {
      answer: `Sample bowling figures for Innings ${active.number}: ${summary}.`,
      source: "deterministic_fallback",
      grounded: true,
    };
  }

  if (q.includes("previous over")) {
    const prev = match.recentBalls.filter((b) => b.overNumber === 16);
    if (prev.length === 0) {
      return {
        answer: "Previous over events are not available in this sample fixture.",
        unsupported: true,
        grounded: false,
      };
    }
    const runs = prev.reduce((sum, b) => sum + b.runs, 0);
    const wickets = prev.filter((b) => b.isWicket).length;
    return {
      answer: `Over 16 yielded ${runs} run${runs === 1 ? "" : "s"} and ${wickets} wicket${wickets === 1 ? "" : "s"} in the sample sequence.`,
      statHighlight: `Over 16 · ${runs}/${wickets}`,
      source: "deterministic_fallback",
      grounded: true,
    };
  }

  return {
    answer:
      "I can only answer questions supported by stored match data. That detail is not available in the current sample fixture.",
    unsupported: true,
    grounded: false,
    source: "refusal",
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
  const nextIdRef = React.useRef(1);

  const isProviderWithoutBbb =
    match.id !== "demo" && !match.isSampleData && match.recentBalls.length === 0;
  const suggestedQuestions = React.useMemo(() => getSuggestedQuestions(match), [match]);

  const submitQuestion = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || loading) return;
    setQuestion("");

    if (!useRealApi) {
      const response = answerFromSampleMatch(match, trimmed);
      setEntries((prev) => [
        ...prev,
        { id: `qa-${nextIdRef.current++}`, question: trimmed, ...response },
      ]);
      return;
    }

    setLoading(true);
    try {
      const res = (await apiClient.askMatch(match.id, { question: trimmed })) as {
        answer: string;
        source?: "gemini" | "deterministic_fallback" | "refusal";
        grounded?: boolean;
      };
      const unsupported =
        res.source === "refusal" ||
        res.grounded === false ||
        /insufficient stored match data|not available for this match|not included in the available match data/i.test(
          res.answer,
        );
      setEntries((prev) => [
        ...prev,
        {
          id: `qa-${Date.now()}`,
          question: trimmed,
          answer: res.answer,
          source: res.source,
          grounded: res.grounded ?? !unsupported,
          unsupported,
        },
      ]);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Unable to reach Ask the Match API right now.";
      setEntries((prev) => [
        ...prev,
        {
          id: `qa-${Date.now()}`,
          question: trimmed,
          answer: msg,
          unsupported: true,
          grounded: false,
          source: "refusal",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const groundingSubtitle = !useRealApi
    ? "Demo preview · grounded in sample match records"
    : isProviderWithoutBbb
      ? "Answers grounded in verified live score data."
      : "Answers grounded in stored ball-by-ball match data.";

  return (
    <FadeContent>
      <section
        aria-label="Ask the Match AI assistant"
        className={
          compact
            ? "flex h-[540px] flex-col overflow-hidden rounded-lg border border-border bg-card"
            : "flex min-h-[500px] flex-col overflow-hidden rounded-lg border border-border bg-card"
        }
      >
        <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-secondary px-4 py-3.5">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/flash-dynamic-color.png"
              alt=""
              aria-hidden="true"
              className="size-8 shrink-0 object-contain"
            />
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                Ask the Match
                <Badge
                  variant="outline"
                  className="border-border bg-surface-raised px-1.5 py-0 text-[10px] font-medium text-secondary-foreground"
                >
                  Grounded
                </Badge>
              </h2>
              <p className="text-[11px] text-muted-foreground">{groundingSubtitle}</p>
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <div className="space-y-2">
            <p className="text-[11px] font-medium text-muted-foreground">Suggested questions</p>
            <div className="flex flex-wrap gap-2">
              {suggestedQuestions.map((suggested) => (
                <button
                  key={suggested}
                  type="button"
                  disabled={loading}
                  onClick={() => void submitQuestion(suggested)}
                  className="rounded-full border border-border bg-surface-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                >
                  {suggested}
                </button>
              ))}
            </div>
          </div>

          {entries.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-background/50 p-5 text-center">
              <Sparkles className="mx-auto size-5 text-secondary-foreground" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-foreground">
                Ask about {match.teamA.name} vs {match.teamB.name}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {isProviderWithoutBbb
                  ? "Ask for the current score, wickets, overs, run rate, toss, or venue."
                  : "Ask for the top scorer, current run rate, wickets fallen, previous over, or toss."}
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {entries.map((entry) => (
                <div key={entry.id} className="space-y-2">
                  <div className="ml-auto max-w-[85%] rounded-lg rounded-br-sm bg-primary px-3.5 py-2 text-sm text-primary-foreground">
                    {entry.question}
                  </div>
                  <div
                    className={
                      entry.unsupported
                        ? "max-w-[92%] rounded-lg rounded-bl-sm border border-warning/35 bg-warning-surface px-4 py-3 text-sm text-foreground"
                        : "max-w-[92%] rounded-lg rounded-bl-sm border border-border bg-surface-secondary px-4 py-3 text-sm text-foreground"
                    }
                  >
                    {entry.unsupported ? (
                      <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-warning">
                        <AlertCircle className="size-3.5" aria-hidden="true" />
                        Insufficient stored data
                      </p>
                    ) : entry.grounded ? (
                      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-success">
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        {entry.source === "gemini"
                          ? "Verified · Gemini"
                          : entry.source === "deterministic_fallback"
                            ? "Verified · Deterministic"
                            : "Verified match data"}
                      </p>
                    ) : null}
                    <p className="leading-relaxed">{entry.answer}</p>
                    {entry.statHighlight && (
                      <span className="mt-2 inline-block rounded-sm border border-border bg-card px-2 py-0.5 text-xs font-semibold text-foreground tabular-stats">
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
          className="flex items-center gap-2 border-t border-border bg-surface-secondary p-3"
        >
          <Input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about this match…"
            aria-label="Ask the Match question"
            className="h-10 border-input bg-background text-sm text-foreground placeholder:text-muted-foreground"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!question.trim() || loading}
            className="size-10 shrink-0 bg-primary text-primary-foreground hover:bg-primary-hover"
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
    </FadeContent>
  );
}
