"use client";

import * as React from "react";
import { CheckCircle2, Lock, Target } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PredictionBucket } from "@krikbuzz/shared";
import type { PredictionItem } from "@/lib/mocks/types";

const BUCKETS: Array<{ value: PredictionBucket; label: string; hint: string }> = [
  { value: "0-5", label: "0–5 runs", hint: "Quiet over" },
  { value: "6-10", label: "6–10 runs", hint: "Steady rate" },
  { value: "11+", label: "11+ runs", hint: "Big over" },
];

export function PredictionsPanel({
  predictions,
  compact = false,
}: {
  predictions: PredictionItem[];
  compact?: boolean;
}) {
  const openPrediction = predictions.find((p) => p.status === "open");
  const [selected, setSelected] = React.useState<PredictionBucket | null>(null);
  const [previewSubmitted, setPreviewSubmitted] = React.useState<PredictionBucket | null>(null);

  const handleSubmit = () => {
    if (!selected) return;
    setPreviewSubmitted(selected);
    toast.info("Preview selection recorded locally — not saved to server.");
  };

  return (
    <div className="space-y-4">
      {openPrediction ? (
        <section
          aria-label="Next over prediction"
          className="rounded-xl border border-border bg-card p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="size-4 text-accent" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-foreground">
                Predict Innings {openPrediction.innings} · Over {openPrediction.over}
              </h2>
            </div>
            <Badge
              variant="outline"
              className="border-accent/40 bg-surface-selected text-xs font-medium text-accent"
            >
              Preview only
            </Badge>
          </div>

          <p className="mt-1.5 text-xs text-muted-foreground">
            {openPrediction.lockNote}. Exact hit: <strong className="text-foreground">10 pts</strong>{" "}
            · Adjacent bucket: <strong className="text-foreground">3 pts</strong> · Miss:{" "}
            <strong className="text-foreground">0 pts</strong>.
          </p>

          <div
            role="radiogroup"
            aria-label={`Run bucket for over ${openPrediction.over}`}
            className="mt-4 grid grid-cols-3 gap-2.5"
          >
            {BUCKETS.map((bucket) => {
              const isSelected = selected === bucket.value;
              return (
                <button
                  key={bucket.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelected(bucket.value)}
                  className={cn(
                    "flex min-h-[60px] flex-col items-center justify-center rounded-xl border px-2 py-2.5 text-center transition-colors focus-visible:ring-2 focus-visible:ring-ring",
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

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              disabled={!selected}
              onClick={handleSubmit}
              className="min-h-[44px] bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
            >
              {previewSubmitted === selected && selected
                ? "Selected (Preview)"
                : "Lock in prediction"}
            </Button>

            {previewSubmitted && (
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
        </section>
      ) : (
        <section className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          No open prediction window right now.
        </section>
      )}

      {!compact && (
        <section aria-label="Prediction history" className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">Your recent overs (sample)</h3>
          <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
            {predictions
              .filter((p) => p.status !== "open")
              .map((item) => (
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
        </section>
      )}
    </div>
  );
}
