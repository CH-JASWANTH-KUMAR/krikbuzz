import { Suspense } from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { AppHeader } from "@/components/navigation/app-header";
import { Button } from "@/components/ui/button";

export default function AdminPreviewPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Suspense fallback={<div className="h-14 border-b border-border bg-background" />}>
        <AppHeader />
      </Suspense>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-12">
        <div className="rounded-2xl border border-warning/35 bg-card p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-warning-surface text-warning">
              <ShieldAlert className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-score text-2xl font-bold text-foreground">
                Admin Controls (Protected)
              </h1>
              <p className="text-xs text-muted-foreground">
                Server-side role enforcement required for simulation
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Triggering match deliveries via{" "}
            <code className="font-mono text-foreground">POST /api/matches/:id/simulate</code> is
            restricted strictly to authenticated <strong className="text-foreground">admin</strong>{" "}
            users on the server (HTTP <code className="font-mono text-foreground">403</code> for
            fans, <code className="font-mono text-foreground">401</code> when signed out).
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild className="bg-primary text-primary-foreground hover:bg-primary-hover">
              <Link href="/login">Sign in as Admin</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/matches/demo">Return to Live Demo</Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
