import { Suspense } from "react";
import { MatchesClient } from "@/components/match/matches-client";
import { HeroSkeleton } from "@/components/states/view-states";

export default function MatchesPage() {
  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
      <Suspense fallback={<HeroSkeleton />}>
        <MatchesClient />
      </Suspense>
    </div>
  );
}
