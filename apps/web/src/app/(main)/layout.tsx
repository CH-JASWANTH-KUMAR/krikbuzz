import { Suspense, type ReactNode } from "react";
import { AppHeader } from "@/components/navigation/app-header";
import { FooterServiceStatus } from "@/components/navigation/footer-service-status";

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>
      <Suspense fallback={<div className="h-14 border-b border-border bg-navigation" />}>
        <AppHeader />
      </Suspense>
      <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
        <Suspense fallback={<div className="flex-1 bg-background" />}>{children}</Suspense>
      </main>
      <footer className="hidden border-t border-border bg-navigation py-6 md:block">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-6 lg:px-8 text-xs text-muted-foreground">
          <span>Krikbuzz Live · Editorial cricket broadcast &amp; match centre</span>
          <Suspense fallback={<span>Checking service status…</span>}>
            <FooterServiceStatus />
          </Suspense>
        </div>
      </footer>
    </div>
  );
}
