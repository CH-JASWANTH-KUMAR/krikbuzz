import { Suspense } from "react";
import Link from "next/link";
import { Lock, Radio, ShieldAlert, Terminal } from "lucide-react";
import { AppHeader } from "@/components/navigation/app-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function AdminPreviewPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Suspense fallback={<div className="h-14 border-b border-border bg-background" />}>
        <AppHeader />
      </Suspense>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-12">
        <div className="overflow-hidden rounded-2xl border border-warning/35 bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-warning-surface/50 px-6 py-5">
            <div className="flex items-center gap-3">
              <div className="flex size-11 items-center justify-center rounded-xl bg-warning/15 text-warning">
                <ShieldAlert className="size-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="font-score text-2xl font-bold text-foreground">
                  Admin Operations Console
                </h1>
                <p className="text-xs text-muted-foreground">
                  Protected by server-side RBAC enforcement
                </p>
              </div>
            </div>
            <Badge
              variant="outline"
              className="gap-1 border-warning/40 bg-background/50 text-xs font-semibold text-warning"
            >
              <Lock className="size-3" aria-hidden="true" />
              Admin role required
            </Badge>
          </div>

          <div className="space-y-5 p-6">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Triggering match deliveries via{" "}
              <code className="rounded bg-surface-raised px-1.5 py-0.5 font-mono text-xs text-foreground">
                POST /api/matches/:id/simulate
              </code>{" "}
              is strictly enforced on the Express server. Unauthenticated calls return HTTP{" "}
              <code className="font-mono text-foreground">401</code> and fan tokens return HTTP{" "}
              <code className="font-mono text-foreground">403</code>.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-surface-raised/60 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Radio className="size-3.5 text-accent" aria-hidden="true" />
                  Simulator Endpoint
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Dispatches persisted deliveries in monotonic sequence order with automatic innings
                  transition.
                </p>
              </div>
              <div className="rounded-xl border border-border bg-surface-raised/60 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <Terminal className="size-3.5 text-accent" aria-hidden="true" />
                  Environment Guard
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Set <code className="font-mono text-foreground">SIMULATOR_ENABLED=true</code> for
                  continuous always-live demo playback.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <Button asChild className="bg-primary text-primary-foreground hover:bg-primary-hover">
                <Link href="/login">Sign in as Admin</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/matches/demo">Return to Live Demo</Link>
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
