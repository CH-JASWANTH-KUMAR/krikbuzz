import type { Metadata } from "next";
import { Suspense } from "react";
import { MatchesClient } from "@/components/match/matches-client";
import { HeroSkeleton } from "@/components/states/view-states";

export const metadata: Metadata = {
  title: "Matches — Live Scores, Fixtures & Results",
  description:
    "Browse live cricket matches, upcoming fixtures, and recent results across ODI, T20, and Test formats.",
};

export default function MatchesPage() {
  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
      <Suspense fallback={<HeroSkeleton />}>
        <MatchesClient />
      </Suspense>
    </div>
  );
}
