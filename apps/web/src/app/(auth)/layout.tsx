import type { ReactNode } from "react";
import Link from "next/link";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link
        href="/"
        className="mb-6 flex items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className="flex size-9 items-center justify-center rounded-lg bg-primary font-score text-lg font-extrabold text-primary-foreground"
          aria-hidden="true"
        >
          KB
        </span>
        <span className="font-score text-2xl font-bold tracking-wide text-foreground">
          KRIKBUZZ <span className="text-accent">LIVE</span>
        </span>
      </Link>
      {children}
    </div>
  );
}
