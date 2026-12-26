"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0?: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}
import { FadeContent } from "@/components/react-bits/fade-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiClient, ApiError } from "@/lib/api/client";
import { IS_DEMO_MODE } from "@/lib/config";
import { formatOvers, formatRunRate } from "@/lib/formatters/cricket";
import type { MatchDetail } from "@/lib/mocks/types";

interface EvidenceItem {
  type: string;
  label: string;
  value: string;
  source: string;
  matchId: string;
  innings?: number;
  over?: number;
  seq?: number;
}

interface QaEntry {
  id: string;
  question: string;
  answer: string;
  statHighlight?: string;
  source?: "gemini" | "deterministic_fallback" | "refusal";
  grounded?: boolean;
  unsupported?: boolean;
  evidence?: EvidenceItem[];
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
  const [isListening, setIsListening] = React.useState(false);
  const [voiceError, setVoiceError] = React.useState<string | null>(null);
  const [speakingId, setSpeakingId] = React.useState<string | null>(null);
  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);
  const nextIdRef = React.useRef(1);
  const speechSupported =
    typeof window !== "undefined" && Boolean(getSpeechRecognitionCtor());
  const ttsSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  React.useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleVoiceInput = () => {
    setVoiceError(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError("Voice recognition is not supported in this browser. Please type your question.");
      return;
    }
    try {
      const recognition = new Ctor();
      recognition.lang = "en-US";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const first = event.results?.[0]?.[0]?.transcript?.trim();
        if (first) {
          setQuestion((prev) => (prev.trim() ? `${prev.trim()} ${first}` : first));
        } else {
          setVoiceError("No speech detected. Please try again.");
        }
      };
      recognition.onerror = (event) => {
        const code = event.error ?? "unknown";
        if (code === "not-allowed" || code === "service-not-allowed") {
          setVoiceError("Microphone permission denied. Allow access to use voice questions.");
        } else if (code === "no-speech") {
          setVoiceError("No speech detected. Please try again.");
        } else if (code === "network") {
          setVoiceError("Voice recognition network error. You can type your question instead.");
        } else {
          setVoiceError("Could not capture voice input. Please try typing.");
        }
        setIsListening(false);
      };
      recognition.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError("Unable to start microphone input.");
    }
  };

  const toggleSpeak = (entryId: string, text: string) => {
    if (!ttsSupported) return;
    if (speakingId === entryId) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(entryId);
    window.speechSynthesis.speak(utterance);
  };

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
        evidence?: EvidenceItem[];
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
          id: `qa-${nextIdRef.current++}`,
          question: trimmed,
          answer: res.answer,
          source: res.source,
          grounded: res.grounded ?? !unsupported,
          unsupported,
          evidence: res.evidence,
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
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {entry.statHighlight && (
                        <span className="inline-block rounded-sm border border-border bg-card px-2 py-0.5 text-xs font-semibold text-foreground tabular-stats">
                          {entry.statHighlight}
                        </span>
                      )}
                      {ttsSupported && (
                        <button
                          type="button"
                          onClick={() => toggleSpeak(entry.id, entry.answer)}
                          aria-label={
                            speakingId === entry.id ? "Stop reading answer" : "Read answer aloud"
                          }
                          className="inline-flex items-center gap-1 rounded-sm border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-secondary-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {speakingId === entry.id ? (
                            <>
                              <VolumeX className="size-3" aria-hidden="true" />
                              Stop
                            </>
                          ) : (
                            <>
                              <Volume2 className="size-3" aria-hidden="true" />
                              Read aloud
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    {entry.evidence && entry.evidence.length > 0 && (
                      <details className="mt-2.5 rounded-md border border-border bg-card px-3 py-2 text-xs">
                        <summary className="cursor-pointer font-semibold text-secondary-foreground hover:text-foreground">
                          Why this answer? ({entry.evidence.length} verified{" "}
                          {entry.evidence.length === 1 ? "fact" : "facts"})
                        </summary>
                        <ul className="mt-2 space-y-1.5 border-t border-border pt-2">
                          {entry.evidence.map((ev, idx) => (
                            <li key={`${ev.label}-${idx}`} className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="text-muted-foreground">{ev.label}</span>
                              {ev.seq ? (
                                <Link
                                  href={`/matches/${encodeURIComponent(ev.matchId)}/commentary?seq=${ev.seq}`}
                                  className="font-medium text-foreground underline decoration-border underline-offset-2 hover:opacity-80 tabular-stats"
                                >
                                  {ev.value} (#{ev.seq})
                                </Link>
                              ) : (
                                <span className="font-medium text-foreground tabular-stats">
                                  {ev.value}
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-border bg-surface-secondary p-3">
          {(voiceError || isListening) && (
            <p
              role="status"
              aria-live="polite"
              className={
                voiceError
                  ? "mb-2 text-xs text-warning"
                  : "mb-2 flex items-center gap-1.5 text-xs text-danger"
              }
            >
              {isListening && (
                <span className="size-2 rounded-full bg-danger animate-live-dot" aria-hidden="true" />
              )}
              {voiceError ?? "Listening... speak your question about this match."}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitQuestion(question);
            }}
            className="flex items-center gap-2"
          >
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about this match..."
              aria-label="Ask the Match question"
              className="h-10 border-input bg-background text-sm text-foreground placeholder:text-muted-foreground"
            />
            {speechSupported && (
              <Button
                type="button"
                variant={isListening ? "destructive" : "outline"}
                size="icon"
                onClick={toggleVoiceInput}
                aria-pressed={isListening}
                aria-label={isListening ? "Stop voice input" : "Ask with voice"}
                className="size-10 shrink-0"
              >
                {isListening ? (
                  <MicOff className="size-4" aria-hidden="true" />
                ) : (
                  <Mic className="size-4" aria-hidden="true" />
                )}
              </Button>
            )}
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
        </div>
      </section>
    </FadeContent>
  );
}
