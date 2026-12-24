import { Suspense } from "react";
import { HomeClient } from "@/components/match/home-client";
import { HeroSkeleton } from "@/components/states/view-states";

export default function MatchesPage() {
  return (
    <div className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6">
      <Suspense fallback={<HeroSkeleton />}>
        <HomeClient />
      </Suspense>
    </div>
  );
}
