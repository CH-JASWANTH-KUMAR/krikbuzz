"use client";

import * as React from "react";
import { RefreshCw, WifiOff } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useConnectionStatus, type ConnectionState } from "@/providers/app-providers";

const STATUS_META: Record<
  ConnectionState,
  { label: string; short: string; dotClass: string; badgeClass: string; description: string }
> = {
  preview: {
    label: "Demo Preview",
    short: "Preview",
    dotClass: "bg-foreground",
    badgeClass: "border-border bg-surface-secondary text-secondary-foreground",
    description: "Demo mode using sample fixtures (NEXT_PUBLIC_DEMO_MODE=true).",
  },
  connecting: {
    label: "Connecting",
    short: "Conn",
    dotClass: "bg-muted-foreground animate-pulse",
    badgeClass: "border-border bg-surface-secondary text-secondary-foreground",
    description: "Checking API and live match WebSocket.",
  },
  live: {
    label: "Live",
    short: "Live",
    dotClass: "bg-danger animate-live-dot",
    badgeClass: "border-danger/35 bg-danger-surface text-foreground",
    description: "Connected to live match feed.",
  },
  syncing: {
    label: "Syncing",
    short: "Sync",
    dotClass: "bg-foreground animate-pulse",
    badgeClass: "border-border bg-surface-raised text-foreground",
    description: "Replaying missed deliveries in sequence order.",
  },
  reconnecting: {
    label: "Reconnecting",
    short: "Retry",
    dotClass: "bg-warning animate-pulse",
    badgeClass: "border-warning/35 bg-warning-surface text-foreground",
    description: "Connection interrupted. Attempting to reconnect.",
  },
  offline: {
    label: "Offline",
    short: "Offline",
    dotClass: "bg-warning",
    badgeClass: "border-warning/35 bg-warning-surface text-foreground",
    description: "No network connection detected.",
  },
  error: {
    label: "Connection Error",
    short: "Error",
    dotClass: "bg-danger",
    badgeClass: "border-danger/35 bg-danger-surface text-foreground",
    description: "Unable to reach the Krikbuzz API server.",
  },
};

export function ConnectionIndicator({ compact = false }: { compact?: boolean }) {
  const { status, lastSeq } = useConnectionStatus();
  const meta = STATUS_META[status];

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring",
            meta.badgeClass,
          )}
          aria-label={`${meta.label}. ${meta.description}`}
        >
          {status === "offline" ? (
            <WifiOff className="size-3 text-warning" aria-hidden="true" />
          ) : status === "syncing" || status === "reconnecting" ? (
            <RefreshCw className="size-3 animate-spin text-accent" aria-hidden="true" />
          ) : (
            <span className={cn("size-2 rounded-full", meta.dotClass)} aria-hidden="true" />
          )}
          <span>{compact ? meta.short : meta.label}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-xs border-border bg-popover text-popover-foreground">
        <p className="text-xs font-medium">{meta.description}</p>
        {status !== "preview" && lastSeq > 0 ? (
          <p className="mt-1 text-xs text-muted-foreground tabular-stats">Last synced seq: #{lastSeq}</p>
        ) : null}
      </TooltipContent>
    </Tooltip>
  );
}
