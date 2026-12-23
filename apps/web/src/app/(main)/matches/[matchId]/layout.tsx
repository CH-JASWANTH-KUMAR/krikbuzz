import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { MatchShell } from "@/components/layout/match-shell";
import { HeroSkeleton } from "@/components/states/view-states";
import { getSampleMatchById } from "@/lib/mocks/fixtures";

async function MatchShellLoader({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const match = getSampleMatchById(matchId);

  if (!match) {
    notFound();
  }

  return <MatchShell match={match}>{children}</MatchShell>;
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
