import * as React from "react";
import { cn } from "@/lib/utils";
import type { BallEventType } from "@krikbuzz/shared";

interface BallPillProps {
  label: string;
  eventType: BallEventType;
  description?: string;
  size?: "sm" | "md";
}

export function BallPill({ label, eventType, description, size = "md" }: BallPillProps) {
  const toneClass =
    eventType === "wicket"
      ? "bg-danger-solid text-white border-danger/60"
      : eventType === "six"
        ? "bg-primary text-primary-foreground border-event-six/70"
        : eventType === "four"
          ? "bg-surface-selected text-event-four border-event-four/60"
          : eventType === "wide" || eventType === "no_ball"
            ? "bg-warning-surface text-warning border-warning/40"
            : eventType === "dot"
              ? "bg-muted text-event-dot border-border"
              : "bg-surface-raised text-foreground border-border";

  const accessibleLabel =
    description ??
    (eventType === "wicket"
      ? "Wicket"
      : eventType === "six"
        ? "Six runs"
        : eventType === "four"
          ? "Four runs"
          : eventType === "dot"
            ? "Dot ball"
            : eventType === "wide"
              ? "Wide ball"
              : eventType === "no_ball"
                ? "No ball"
                : `${label} runs`);

  return (
    <span
      role="img"
      aria-label={accessibleLabel}
      title={accessibleLabel}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full border font-bold tabular-stats",
        size === "sm" ? "h-6 min-w-6 px-1.5 text-[11px]" : "h-8 min-w-8 px-2 text-xs",
        toneClass,
      )}
    >
      {label}
    </span>
  );
}
