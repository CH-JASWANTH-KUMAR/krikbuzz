"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Lock, LogIn, Target } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSubmitPrediction } from "@/hooks/use-krikbuzz-queries";
import { ApiError } from "@/lib/api/client";
import type { ApiPredictionRecord } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import type { PredictionBucket } from "@krikbuzz/shared";
import type { PredictionItem } from "@/lib/mocks/types";

const BUCKETS: Array<{ value: PredictionBucket; label: string; hint: string }> = [
  { value: "0-5", label: "0–5 runs", hint: "Quiet over" },
  { value: "6-10", label: "6–10 runs", hint: "Steady rate" },
  { value: "11+", label: "11+ runs", hint: "Big over" },
];

function mapServerPredictionToItem(p: ApiPredictionRecord, isLockedRealtime: boolean): PredictionItem {
  const effectiveStatus =
    p.status === "settled"
      ? "settled"
      : p.status === "locked" || isLockedRealtime
        ? "locked"
        : "locked";
  return {
    id: p.id,
    matchId: p.matchId,
    innings: p.inningsNumber === 2 ? 2 : 1,
    over: p.overNumber,
    status: effectiveStatus,
    selectedBucket: p.bucket,
    actualRuns: p.actualRuns ?? undefined,
    pointsAwarded:
      p.pointsAwarded === 10 || p.pointsAwarded === 3 || p.pointsAwarded === 0
        ? p.pointsAwarded
        : undefined,
    lockNote:
      p.status === "settled"
        ? `Actual bucket: ${p.actualBucket ?? "—"}`
        : isLockedRealtime || p.status === "locked"
          ? "Locked — over in progress"
          : "Submitted — locks when over starts",
  };
}

export function PredictionsPanel({
  predictions,
  matchId,
  targetInnings = 1,
  targetOver = 1,
  isTargetLocked = false,
  serverPredictions = [],
  lockedOvers,
  isRealMode = false,
  compact = false,
}: {
  predictions: PredictionItem[];
  matchId?: string;
  targetInnings?: 1 | 2;
  targetOver?: number;
  isTargetLocked?: boolean;
  serverPredictions?: ApiPredictionRecord[];
  lockedOvers?: Set<string>;
  isRealMode?: boolean;
  compact?: boolean;
}) {
  const { isAuthenticated, token } = useAuth();
  const submitMutation = useSubmitPrediction(matchId ?? "", token);

  const [selected, setSelected] = React.useState<PredictionBucket | null>(null);
  const [previewSubmitted, setPreviewSubmitted] = React.useState<PredictionBucket | null>(null);
  const [confirmedPrediction, setConfirmedPrediction] = React.useState<ApiPredictionRecord | null>(
    null,
  );
  const [errorText, setErrorText] = React.useState<string | null>(null);

  const existingForTarget = React.useMemo(() => {
    if (!isRealMode) return null;
    if (
      confirmedPrediction &&
      confirmedPrediction.inningsNumber === targetInnings &&
      confirmedPrediction.overNumber === targetOver
    ) {
      return confirmedPrediction;
    }
    return (
      serverPredictions.find(
        (p) => p.inningsNumber === targetInnings && p.overNumber === targetOver,
      ) ?? null
    );
  }, [isRealMode, confirmedPrediction, serverPredictions, targetInnings, targetOver]);

  const effectiveLocked =
    isTargetLocked ||
    Boolean(lockedOvers?.has(`${targetInnings}:${targetOver}`)) ||
    existingForTarget?.status === "locked" ||
    existingForTarget?.status === "settled";

  const openPreview = !isRealMode ? predictions.find((p) => p.status === "open") : undefined;

  const historyItems: PredictionItem[] = isRealMode
    ? serverPredictions
        .filter((p) => !(p.inningsNumber === targetInnings && p.overNumber === targetOver))
        .sort((a, b) => b.inningsNumber - a.inningsNumber || b.overNumber - a.overNumber)
        .map((p) =>
          mapServerPredictionToItem(
            p,
            Boolean(lockedOvers?.has(`${p.inningsNumber}:${p.overNumber}`)),
          ),
        )
    : predictions.filter((p) => p.status !== "open");

  const handleSubmit = async () => {
    if (!selected) return;

    if (!isRealMode) {
      setPreviewSubmitted(selected);
      toast.info("Preview selection recorded locally — not saved to server.");
      return;
    }

    if (!matchId || !isAuthenticated || !token) {
      setErrorText("Please sign in to submit a prediction.");
      return;
    }

    if (submitMutation.isPending) return;

    setErrorText(null);
    try {
      const res = await submitMutation.mutateAsync({
        innings: targetInnings,
        over: targetOver,
        bucket: selected,
      });
      setConfirmedPrediction(res.prediction);
      toast.success(`Prediction ${res.prediction.bucket} confirmed for Over ${targetOver}.`);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorText(err.message);
      } else {
        setErrorText("Unable to submit prediction right now. Please try again.");
      }
    }
  };

  const activeInnings = isRealMode ? targetInnings : (openPreview?.innings ?? 1);
  const activeOver = isRealMode ? targetOver : (openPreview?.over ?? 1);
  const showWindow = isRealMode || Boolean(openPreview);

  return (
    <div className="space-y-4">
      {showWindow ? (
        <section
          aria-label="Next over prediction"
          className="rounded-xl border border-border bg-card p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/target-dynamic-color.png"
                alt=""
                aria-hidden="true"
                className="size-8 shrink-0 object-contain"
              />
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Target className="size-3.5 text-accent" aria-hidden="true" />
                  Predict Innings {activeInnings} · Over {activeOver}
                </h2>
                <p className="text-[11px] text-text-subtle">
                  {isRealMode ? "Server-authoritative scoring & lock" : "Local preview"}
                </p>
              </div>
            </div>
            {isRealMode ? (
              effectiveLocked ? (
                <Badge
                  variant="outline"
                  className="gap-1 border-warning/40 bg-warning-surface text-xs font-medium text-warning"
                >
                  <Lock className="size-3" aria-hidden="true" />
                  Locked
                </Badge>
              ) : existingForTarget ? (
                <Badge
                  variant="outline"
                  className="gap-1 border-success/40 bg-success-surface text-xs font-medium text-success"
                >
                  <CheckCircle2 className="size-3" aria-hidden="true" />
                  Submitted
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="border-accent/40 bg-surface-selected text-xs font-medium text-accent"
                >
                  Open
                </Badge>
              )
            ) : (
              <Badge
                variant="outline"
                className="border-accent/40 bg-surface-selected text-xs font-medium text-accent"
              >
                Preview only
              </Badge>
            )}
          </div>

          <p className="mt-1.5 text-xs text-muted-foreground">
            {isRealMode
              ? "Locks automatically when the first ball of this over is bowled."
              : openPreview?.lockNote}{" "}
            Exact hit: <strong className="text-foreground">10 pts</strong> · Adjacent bucket:{" "}
            <strong className="text-foreground">3 pts</strong> · Miss:{" "}
            <strong className="text-foreground">0 pts</strong>.
          </p>

          {isRealMode && !isAuthenticated && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-raised px-3 py-2.5 text-xs text-muted-foreground">
              <span>Sign in to lock in your prediction and climb the leaderboard.</span>
              <Link
                href="/login"
                className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
              >
                <LogIn className="size-3.5" aria-hidden="true" />
                Sign in
              </Link>
            </div>
          )}

          {isRealMode && existingForTarget ? (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-success/30 bg-success-surface/60 px-4 py-3 text-sm"
            >
              <span className="flex items-center gap-2 font-medium text-foreground">
                <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
                Your pick: <strong className="tabular-stats">{existingForTarget.bucket} runs</strong>
              </span>
              <span className="text-xs text-muted-foreground">
                {existingForTarget.status === "settled"
                  ? `${existingForTarget.actualRuns ?? 0} runs · +${existingForTarget.pointsAwarded ?? 0} pts`
                  : effectiveLocked
                    ? "Locked — awaiting over completion"
                    : "Confirmed by server"}
              </span>
            </div>
          ) : (
            <>
              <div
                role="radiogroup"
                aria-label={`Run bucket for over ${activeOver}`}
                className="mt-4 grid grid-cols-3 gap-2.5"
              >
                {BUCKETS.map((bucket) => {
                  const isSelected = selected === bucket.value;
                  const disabled = isRealMode && (effectiveLocked || !isAuthenticated);
                  return (
                    <button
                      key={bucket.value}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={disabled || submitMutation.isPending}
                      onClick={() => setSelected(bucket.value)}
                      className={cn(
                        "flex min-h-[60px] flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
                        isSelected
                          ? "border-accent bg-surface-selected text-foreground"
                          : "border-input/80 bg-surface-raised text-muted-foreground hover:bg-surface-hover hover:text-foreground",
                      )}
                    >
                      <span className="font-score text-xl leading-tight font-bold text-foreground tabular-stats">
                        {bucket.label}
                      </span>
                      <span className="text-[11px]">{bucket.hint}</span>
                    </button>
                  );
                })}
              </div>

              {errorText && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-lg border border-danger/35 bg-danger-surface px-3 py-2 text-xs text-foreground"
                >
                  <AlertTriangle
                    className="mt-0.5 size-3.5 shrink-0 text-danger"
                    aria-hidden="true"
                  />
                  <span>{errorText}</span>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <Button
                  type="button"
                  disabled={
                    !selected ||
                    submitMutation.isPending ||
                    (isRealMode && (!isAuthenticated || effectiveLocked))
                  }
                  onClick={() => void handleSubmit()}
                  className="min-h-[44px] bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
                >
                  {submitMutation.isPending
                    ? "Submitting…"
                    : !isRealMode && previewSubmitted === selected && selected
                      ? "Selected (Preview)"
                      : "Lock in prediction"}
                </Button>

                {!isRealMode && previewSubmitted && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-1.5 text-xs font-medium text-warning"
                  >
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    Local preview: {previewSubmitted} selected (not persisted to backend).
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      ) : (
        <section className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          No open prediction window right now.
        </section>
      )}

      {!compact && (
        <section aria-label="Prediction history" className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            {isRealMode ? "Your recent overs" : "Your recent overs (sample)"}
          </h3>
          {historyItems.length === 0 ? (
            <div className="rounded-xl border border-border bg-card px-4 py-6 text-center text-sm text-muted-foreground">
              {isRealMode && !isAuthenticated
                ? "Sign in to view your prediction history."
                : "No past predictions for this match yet."}
            </div>
          ) : (
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {historyItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-foreground tabular-stats">
                      Innings {item.innings} · Over {item.over}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Pick: <strong className="text-foreground">{item.selectedBucket ?? "—"}</strong>{" "}
                      · {item.lockNote}
                    </p>
                  </div>

                  {item.status === "locked" ? (
                    <Badge
                      variant="outline"
                      className="gap-1 border-warning/40 bg-warning-surface text-warning"
                    >
                      <Lock className="size-3" aria-hidden="true" />
                      Locked
                    </Badge>
                  ) : (
                    <Badge
                      className={cn(
                        "tabular-stats",
                        item.pointsAwarded === 10
                          ? "border-transparent bg-success-surface text-success"
                          : item.pointsAwarded === 3
                            ? "border-transparent bg-warning-surface text-warning"
                            : "border-transparent bg-danger-surface text-danger",
                      )}
                    >
                      {item.actualRuns !== undefined && `${item.actualRuns} runs · `}+
                      {item.pointsAwarded ?? 0} pts
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
