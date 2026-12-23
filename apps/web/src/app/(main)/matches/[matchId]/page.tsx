import { Suspense } from "react";
import { MatchOverviewClient } from "@/components/match/match-overview-client";
import { MatchOverviewSkeleton } from "@/components/states/view-states";

export default function MatchOverviewPage() {
  return (
    <Suspense fallback={<MatchOverviewSkeleton />}>
      <MatchOverviewClient />
    </Suspense>
  );
}
