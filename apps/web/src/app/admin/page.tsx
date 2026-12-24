import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { AppIcon, CricketIcon } from "@/components/icons";
import { AppHeader } from "@/components/navigation/app-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Admin Operations Console",
  robots: { index: false, follow: false },
};

export default function AdminPreviewPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Suspense fallback={<div className="h-14 border-b border-border bg-navigation" />}>
        <AppHeader />
      </Suspense>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-secondary px-6 py-5">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-md border border-border bg-card text-warning">
                <AppIcon name="shield_check" size={20} />
              </div>
              <div>
                <h1 className="font-score text-2xl font-bold tracking-wide text-foreground">
                  Admin Operations Console
                </h1>
                <p className="text-xs text-muted-foreground">
                  Protected by server-side RBAC enforcement
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-warning/35 bg-warning-surface px-2.5 py-1 text-[10px] font-semibold tracking-wider text-warning uppercase">
              Admin role required
            </span>
          </div>

          <div className="space-y-6 p-6">
            <p className="text-sm leading-relaxed text-secondary-foreground">
              Triggering simulator deliveries via{" "}
              <code className="rounded bg-surface-secondary px-1.5 py-0.5 font-mono text-xs text-foreground">
                POST /api/matches/:id/simulate
              </code>{" "}
              is strictly enforced on the Express server. Unauthenticated calls return HTTP{" "}
              <code className="font-mono text-foreground">401</code> and fan tokens return HTTP{" "}
              <code className="font-mono text-foreground">403</code>.
            </p>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-md border border-border bg-surface-secondary p-4">
                <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <CricketIcon name="live_match" size={14} className="text-secondary-foreground" />
                  Demo Simulator Control
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  Dispatches persisted deliveries in monotonic sequence order with automatic innings
                  transition and cycle resets.
                </p>
              </div>
              <div className="rounded-md border border-border bg-surface-secondary p-4">
                <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <AppIcon name="settings" size={14} className="text-secondary-foreground" />
                  Provider &amp; Infrastructure
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                  Check API, PostgreSQL, Redis, and CricketData.org sync readiness using{" "}
                  <code className="font-mono text-foreground">pnpm dev:ready</code>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <Button asChild className="bg-primary text-primary-foreground hover:bg-primary-hover">
                <Link href="/login">Sign in as Admin</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/matches/demo">Return to Demo Centre</Link>
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
