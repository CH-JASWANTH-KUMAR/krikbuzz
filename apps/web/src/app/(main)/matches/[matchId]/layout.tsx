import { Suspense, type ReactNode } from "react";
import { MatchShell } from "@/components/layout/match-shell";
import { HeroSkeleton } from "@/components/states/view-states";
import { LiveMatchProvider } from "@/providers/live-match-provider";

async function MatchShellLoader({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;

  return (
    <LiveMatchProvider matchId={matchId}>
      <MatchShell matchId={matchId}>{children}</MatchShell>
    </LiveMatchProvider>
  );
}

export default function MatchLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ matchId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-[1600px] px-4 pt-4 sm:px-6">
          <HeroSkeleton />
        </div>
      }
    >
      <MatchShellLoader params={params}>{children}</MatchShellLoader>
    </Suspense>
  );
}
