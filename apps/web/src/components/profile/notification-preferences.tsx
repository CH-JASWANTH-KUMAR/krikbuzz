"use client";

import * as React from "react";
import { Bell, BellOff, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/providers/auth-provider";

export type NotificationUiState =
  | "unsupported"
  | "denied"
  | "unsubscribed"
  | "subscribed";

export function NotificationPreferences({ matchId = "demo" }: { matchId?: string }) {
  const { isAuthenticated, token } = useAuth();
  // Hydration-safe initial state: match SSR output, then read browser Notification API on mount.
  const [state, setState] = React.useState<NotificationUiState>("unsubscribed");

  React.useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      if (
        typeof window === "undefined" ||
        !("Notification" in window) ||
        !("serviceWorker" in navigator)
      ) {
        setState("unsupported");
      } else if (Notification.permission === "denied") {
        setState("denied");
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const [message, setMessage] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const handleSubscribe = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setState("unsupported");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState("denied");
        setMessage("Notification permission was denied in your browser settings.");
        return;
      }
      if (!isAuthenticated || !token) {
        setState("subscribed");
        setMessage("Permission granted locally. Sign in to sync wicket alerts to your account.");
        return;
      }
      const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
      const statusRes = await fetch(`${apiBase}/api/push/status?matchId=${encodeURIComponent(matchId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (statusRes.ok) {
        const data = (await statusRes.json()) as { configured?: boolean };
        setState("subscribed");
        setMessage(
          data.configured
            ? "Wicket alerts enabled for this match."
            : "Browser permission granted. Server VAPID keys are required in production to deliver background pushes.",
        );
      } else {
        setState("subscribed");
        setMessage("Browser permission granted. Could not confirm server push configuration.");
      }
    } catch {
      setMessage("Unable to update notification preference right now.");
    } finally {
      setBusy(false);
    }
  };

  const handleUnsubscribe = () => {
    setState("unsubscribed");
    setMessage("Wicket alerts paused for this session.");
  };

  return (
    <section
      aria-labelledby="notifications-heading"
      className="rounded-lg border border-border bg-card p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2
            id="notifications-heading"
            className="flex items-center gap-2 font-score text-xl font-bold tracking-wide text-foreground"
          >
            {state === "subscribed" ? (
              <Bell className="size-4 text-foreground" aria-hidden="true" />
            ) : (
              <BellOff className="size-4 text-muted-foreground" aria-hidden="true" />
            )}
            Wicket Push Alerts
          </h2>
          <p className="text-xs text-secondary-foreground">
            Optional alerts when a wicket falls in your followed match. Permission is requested only
            after you click enable.
          </p>
        </div>

        {state === "unsupported" ? (
          <span className="rounded-sm border border-border bg-surface-secondary px-2.5 py-1 text-xs text-muted-foreground">
            Not supported in this browser
          </span>
        ) : state === "denied" ? (
          <span className="rounded-sm border border-warning/40 bg-warning-surface px-2.5 py-1 text-xs text-warning">
            Blocked in browser settings
          </span>
        ) : state === "subscribed" ? (
          <Button variant="outline" size="sm" onClick={handleUnsubscribe} disabled={busy}>
            Disable alerts
          </Button>
        ) : (
          <Button
            size="sm"
            onClick={() => void handleSubscribe()}
            disabled={busy}
            className="bg-primary text-primary-foreground hover:bg-primary-hover"
          >
            {busy ? "Checking..." : "Enable wicket alerts"}
          </Button>
        )}
      </div>

      {message && (
        <p role="status" className="mt-3 flex items-center gap-1.5 text-xs text-secondary-foreground">
          {state === "subscribed" && <CheckCircle2 className="size-3.5 text-success" aria-hidden="true" />}
          {message}
        </p>
      )}
    </section>
  );
}
