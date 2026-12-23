import { Suspense } from "react";
import { ScorecardClient } from "@/components/match/match-route-clients";
import { MatchSectionSkeleton } from "@/components/states/view-states";

export default function ScorecardPage() {
  return (
    <Suspense fallback={<MatchSectionSkeleton rows={6} />}>
      <ScorecardClient />
    </Suspense>
  );
}
