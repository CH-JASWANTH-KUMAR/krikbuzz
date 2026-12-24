import Link from "next/link";
import { KrikbuzzBrand } from "@/components/navigation/krikbuzz-brand";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-navigation">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="space-y-3">
            <Link
              href="/"
              className="inline-flex rounded-sm focus-visible:ring-2 focus-visible:ring-ring"
            >
              <KrikbuzzBrand size="md" />
            </Link>
            <p className="max-w-xs text-xs leading-relaxed text-secondary-foreground">
              Real-time cricket scores, match centre coverage, next-over predictions, Fan Zone
              chat, and grounded AI insights.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-semibold tracking-wider text-foreground uppercase">
              Explore
            </h2>
            <ul className="space-y-2 text-xs text-secondary-foreground">
              <li>
                <Link href="/" className="transition-colors hover:text-foreground">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/matches" className="transition-colors hover:text-foreground">
                  Matches
                </Link>
              </li>
              <li>
                <Link href="/matches/demo" className="transition-colors hover:text-foreground">
                  Demo Centre
                </Link>
              </li>
              <li>
                <Link href="/profile" className="transition-colors hover:text-foreground">
                  Profile
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-semibold tracking-wider text-foreground uppercase">
              Match Centre
            </h2>
            <ul className="space-y-2 text-xs text-secondary-foreground">
              <li>
                <Link href="/matches/demo/scorecard" className="transition-colors hover:text-foreground">
                  Scorecard
                </Link>
              </li>
              <li>
                <Link href="/matches/demo/commentary" className="transition-colors hover:text-foreground">
                  Commentary
                </Link>
              </li>
              <li>
                <Link href="/matches/demo/predictions" className="transition-colors hover:text-foreground">
                  Predictions
                </Link>
              </li>
              <li>
                <Link href="/matches/demo/leaderboard" className="transition-colors hover:text-foreground">
                  Leaderboard
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-semibold tracking-wider text-foreground uppercase">
              Interactive
            </h2>
            <ul className="space-y-2 text-xs text-secondary-foreground">
              <li>
                <Link href="/matches/demo/fan-zone" className="transition-colors hover:text-foreground">
                  Fan Zone
                </Link>
              </li>
              <li>
                <Link href="/matches/demo/ask" className="transition-colors hover:text-foreground">
                  Ask Match
                </Link>
              </li>
              <li>
                <Link href="/login" className="transition-colors hover:text-foreground">
                  Sign in
                </Link>
              </li>
              <li>
                <Link href="/signup" className="transition-colors hover:text-foreground">
                  Create account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-score text-lg font-bold tracking-[0.14em] text-muted-foreground uppercase">
            Krikbuzz Live
          </p>
          <p className="text-xs text-muted-foreground">
            &copy; 2026 Krikbuzz Live. Built for live cricket coverage.
          </p>
        </div>
      </div>
    </footer>
  );
}
