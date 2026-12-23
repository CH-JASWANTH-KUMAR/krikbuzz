import { Suspense, type ReactNode } from "react";
import { AppHeader } from "@/components/navigation/app-header";
import { IS_DEMO_MODE } from "@/lib/config";

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Suspense fallback={<div className="h-14 border-b border-border bg-background" />}>
        <AppHeader />
      </Suspense>
      <main className="flex flex-1 flex-col">
        <Suspense fallback={<div className="flex-1 bg-background" />}>{children}</Suspense>
      </main>
      <footer className="hidden border-t border-border bg-background/80 py-5 md:block">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-6 text-xs text-text-subtle">
          <span>Krikbuzz Live · Real-time cricket match centre</span>
          <span>
            {IS_DEMO_MODE
              ? "Demo preview using clearly labelled sample data"
              : "Live mode · PostgreSQL & WebSocket"}
          </span>
        </div>
      </footer>
    </div>
  );
}
