"use client";

import { useConnectionStatus } from "@/providers/app-providers";

const FOOTER_LABELS: Record<string, string> = {
  preview: "Demo preview · sample fixtures",
  connecting: "Checking API and WebSocket...",
  live: "Realtime stream connected",
  syncing: "Syncing missed deliveries...",
  reconnecting: "Reconnecting to realtime stream...",
  offline: "Offline: waiting for network",
  error: "API unreachable: check backend server",
};

export function FooterServiceStatus() {
  const { status, lastSeq } = useConnectionStatus();
  const label = FOOTER_LABELS[status] ?? "Status unknown";
  return (
    <span className="tabular-stats">
      {label}
      {status === "live" && lastSeq > 0 ? ` · seq #${lastSeq}` : ""}
    </span>
  );
}
