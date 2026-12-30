"use client";

import * as React from "react";
import { AlertCircle, Bell, BellOff, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/providers/auth-provider";

export type NotificationUiState =
  | "unsupported"
  | "denied"
  | "unsubscribed"
  | "subscribed";

export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function getApiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");
}

function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

export function NotificationPreferences({
  matchId = "demo",
  compact = false,
}: {
  matchId?: string;
  compact?: boolean;
}) {
  const { isAuthenticated, token } = useAuth();
  const [state, setState] = React.useState<NotificationUiState>("unsubscribed");
  const [message, setMessage] = React.useState<string | null>(null);
  const [isError, setIsError] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  // Hydration-safe capability & existing subscription detection on mount.
  React.useEffect(() => {
    let active = true;
    const detect = async () => {
      if (!isPushSupported()) {
        if (active) setState("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        if (active) setState("denied");
        return;
      }
      if (!isAuthenticated || !token) {
        if (active) setState("unsubscribed");
        return;
      }

      try {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const browserSub = reg ? await reg.pushManager.getSubscription() : null;
        const statusRes = await fetch(
          `${getApiBase()}/api/push/status?matchId=${encodeURIComponent(matchId)}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (!active || !statusRes.ok) return;
        const status = (await statusRes.json()) as {
          configured?: boolean;
          subscribed?: boolean;
        };
        if (browserSub && status.subscribed) {
          setState("subscribed");
          setIsError(false);
          setMessage("Wicket alerts are active for this match.");
        } else {
          setState("unsubscribed");
        }
      } catch {
        // Leave state unsubscribed if status probe fails transiently.
      }
    };

    queueMicrotask(() => {
      if (active) void detect();
    });
    return () => {
      active = false;
    };
  }, [isAuthenticated, token, matchId]);

  const handleSubscribe = async () => {
    if (!isPushSupported()) {
      setState("unsupported");
      return;
    }
    if (!isAuthenticated || !token) {
      setIsError(true);
      setMessage("Sign in to enable wicket push alerts for this match.");
      return;
    }

    setBusy(true);
    setMessage(null);
    setIsError(false);

    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState("denied");
        setIsError(true);
        setMessage("Notification permission was denied in your browser settings.");
        return;
      }

      const apiBase = getApiBase();
      const statusRes = await fetch(
        `${apiBase}/api/push/status?matchId=${encodeURIComponent(matchId)}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!statusRes.ok) {
        setIsError(true);
        setMessage("Could not reach the push notification service. Please try again.");
        return;
      }

      const status = (await statusRes.json()) as {
        configured?: boolean;
        vapidPublicKey?: string | null;
      };
      if (!status.configured || !status.vapidPublicKey) {
        setState("unsubscribed");
        setIsError(true);
        setMessage(
          "Server Web Push (VAPID keys) is not configured yet. Contact the administrator to enable delivery.",
        );
        return;
      }

      const existingReg = await navigator.serviceWorker.getRegistration("/sw.js");
      const registration = existingReg ?? (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(status.vapidPublicKey),
        });
      }

      const json = subscription.toJSON();
      const endpoint = json.endpoint;
      const p256dh = json.keys?.p256dh;
      const auth = json.keys?.auth;
      if (!endpoint || !p256dh || !auth) {
        setIsError(true);
        setMessage("Browser returned an incomplete push subscription. Please try again.");
        return;
      }

      const saveRes = await fetch(`${apiBase}/api/push/subscribe`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ matchId, endpoint, keys: { p256dh, auth } }),
      });
      if (!saveRes.ok) {
        setIsError(true);
        setMessage("Failed to save your push subscription on the server. Please retry.");
        return;
      }

      setState("subscribed");
      setIsError(false);
      setMessage("Wicket alerts enabled for this match.");
    } catch {
      setIsError(true);
      setMessage("Unable to enable push notifications right now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleUnsubscribe = async () => {
    setBusy(true);
    setMessage(null);
    setIsError(false);
    try {
      let endpoint: string | undefined;
      let browserSub: PushSubscription | null = null;
      if (isPushSupported()) {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        browserSub = reg ? await reg.pushManager.getSubscription() : null;
        endpoint = browserSub?.endpoint;
      }

      if (isAuthenticated && token) {
        const res = await fetch(`${getApiBase()}/api/push/unsubscribe`, {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ matchId, ...(endpoint ? { endpoint } : {}) }),
        });
        if (!res.ok) {
          setIsError(true);
          setMessage("Could not remove your subscription from the server. Please retry.");
          return;
        }
      }

      if (browserSub) {
        await browserSub.unsubscribe().catch(() => {});
      }

      setState("unsubscribed");
      setIsError(false);
      setMessage("Wicket alerts disabled for this match.");
    } catch {
      setIsError(true);
      setMessage("Unable to disable push notifications right now. Please retry.");
    } finally {
      setBusy(false);
    }
  };

  if (compact) {
    return (
      <section
        aria-labelledby="notifications-heading"
        className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-border bg-card px-3.5 py-2.5"
      >
        <div className="flex min-w-0 items-center gap-2">
          {state === "subscribed" ? (
            <Bell className="size-3.5 shrink-0 text-foreground" aria-hidden="true" />
          ) : (
            <BellOff className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          )}
          <span id="notifications-heading" className="text-xs font-semibold text-foreground">
            Wicket Alerts
          </span>
          {message && (
            <span
              role="status"
              className={
                isError
                  ? "truncate text-[11px] text-warning"
                  : "truncate text-[11px] text-muted-foreground"
              }
            >
              · {message}
            </span>
          )}
        </div>

        {state === "unsupported" ? (
          <span className="rounded-sm border border-border bg-surface-secondary px-2 py-0.5 text-[11px] text-muted-foreground">
            Not supported
          </span>
        ) : state === "denied" ? (
          <span className="rounded-sm border border-warning/40 bg-warning-surface px-2 py-0.5 text-[11px] text-warning">
            Blocked
          </span>
        ) : state === "subscribed" ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleUnsubscribe()}
            disabled={busy}
            className="h-8 text-xs"
          >
            {busy ? (
              <>
                <Loader2 className="mr-1.5 size-3 animate-spin" aria-hidden="true" />
                Disabling...
              </>
            ) : (
              "Disable Wicket Alerts"
            )}
          </Button>
        ) : (
          <Button
            size="sm"
            onClick={() => void handleSubscribe()}
            disabled={busy}
            className="h-8 bg-primary text-xs text-primary-foreground hover:bg-primary-hover"
          >
            {busy ? (
              <>
                <Loader2 className="mr-1.5 size-3 animate-spin" aria-hidden="true" />
                Enabling...
              </>
            ) : (
              "Enable Wicket Alerts"
            )}
          </Button>
        )}
      </section>
    );
  }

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
            Optional alerts when a wicket falls in this match. Permission is requested only after
            you click enable.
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
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleUnsubscribe()}
            disabled={busy}
          >
            {busy ? (
              <>
                <Loader2 className="mr-1.5 size-3.5 animate-spin" aria-hidden="true" />
                Disabling...
              </>
            ) : (
              "Disable alerts"
            )}
          </Button>
        ) : (
          <Button
            size="sm"
            onClick={() => void handleSubscribe()}
            disabled={busy}
            className="bg-primary text-primary-foreground hover:bg-primary-hover"
          >
            {busy ? (
              <>
                <Loader2 className="mr-1.5 size-3.5 animate-spin" aria-hidden="true" />
                Enabling...
              </>
            ) : (
              "Enable wicket alerts"
            )}
          </Button>
        )}
      </div>

      {message && (
        <p
          role="status"
          className={
            isError
              ? "mt-3 flex items-center gap-1.5 text-xs text-warning"
              : "mt-3 flex items-center gap-1.5 text-xs text-secondary-foreground"
          }
        >
          {isError ? (
            <AlertCircle className="size-3.5 shrink-0 text-warning" aria-hidden="true" />
          ) : state === "subscribed" ? (
            <CheckCircle2 className="size-3.5 shrink-0 text-success" aria-hidden="true" />
          ) : null}
          {message}
        </p>
      )}
    </section>
  );
}
