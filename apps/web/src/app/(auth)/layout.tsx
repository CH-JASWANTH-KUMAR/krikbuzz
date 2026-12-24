import type { ReactNode } from "react";
import Link from "next/link";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link
        href="/"
        className="mb-7 flex items-center gap-2.5 rounded-sm focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className="flex size-8 items-center justify-center rounded-sm bg-primary font-score text-sm font-extrabold text-primary-foreground"
          aria-hidden="true"
        >
          KB
        </span>
        <span className="font-score text-xl font-bold tracking-[0.06em] text-foreground">
          KRIKBUZZ{" "}
          <span className="font-sans text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            Live
          </span>
        </span>
      </Link>
      {children}
    </div>
  );
}
