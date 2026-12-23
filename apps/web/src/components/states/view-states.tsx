import * as React from "react";
import { AlertCircle, RefreshCw, WifiOff } from "lucide-react";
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
  onRetry,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-xl border border-danger/30 bg-danger-surface p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-foreground">{title}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry} className="shrink-0">
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Retry
        </Button>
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
        <span>Offline — displaying last loaded sample data.</span>
      </span>
      {onRetry && (
        <Button variant="ghost" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
