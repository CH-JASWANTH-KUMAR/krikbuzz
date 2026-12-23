import * as React from "react";
import { AlertCircle, CheckCircle2, RefreshCw, Terminal, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function HeroSkeleton() {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-36 bg-muted" />
        <Skeleton className="h-5 w-20 bg-muted" />
      </div>
      <div className="mt-5 space-y-3">
        <Skeleton className="h-12 w-56 bg-muted" />
        <Skeleton className="h-4 w-72 max-w-full bg-muted" />
      </div>
      <div className="mt-5 flex gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="size-8 rounded-full bg-muted" />
        ))}
      </div>
    </div>
  );
}

export function MatchSectionSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-5" aria-busy="true">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-32 bg-muted" />
        <Skeleton className="h-4 w-16 bg-muted" />
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full rounded-lg bg-muted" />
        ))}
      </div>
    </div>
  );
}

export function MatchOverviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <MatchSectionSkeleton rows={3} />
      <MatchSectionSkeleton rows={2} />
      <MatchSectionSkeleton rows={4} />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card px-6 py-12 text-center">
      {icon && (
        <div
          className="mb-3 flex size-12 items-center justify-center rounded-xl bg-surface-raised text-accent"
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  description,
  hints,
  onRetry,
}: {
  title?: string;
  description: string;
  hints?: string[];
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="overflow-hidden rounded-2xl border border-danger/35 bg-card"
    >
      <div className="flex flex-col gap-4 bg-danger-surface/80 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-danger/15 text-danger">
            <AlertCircle className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
        {onRetry && (
          <Button
            size="sm"
            onClick={onRetry}
            className="min-h-[40px] shrink-0 bg-primary px-4 font-semibold text-primary-foreground hover:bg-primary-hover"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Retry connection
          </Button>
        )}
      </div>
      {hints && hints.length > 0 && (
        <div className="space-y-2.5 border-t border-border bg-card px-5 py-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <Terminal className="size-3.5 text-accent" aria-hidden="true" />
            Quick checks
          </p>
          <ul className="space-y-1.5 text-xs text-muted-foreground">
            {hints.map((hint) => (
              <li key={hint} className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 size-3.5 shrink-0 text-text-subtle"
                  aria-hidden="true"
                />
                <span>{hint}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function OfflineBanner({ onRetry }: { onRetry?: () => void }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-3 rounded-xl border border-warning/35 bg-warning-surface px-4 py-2.5 text-sm text-foreground"
    >
      <span className="flex items-center gap-2">
        <WifiOff className="size-4 shrink-0 text-warning" aria-hidden="true" />
        <span>Offline — displaying last loaded data.</span>
      </span>
      {onRetry && (
        <Button variant="ghost" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
