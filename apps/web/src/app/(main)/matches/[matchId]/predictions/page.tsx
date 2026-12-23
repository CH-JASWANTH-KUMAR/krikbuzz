import { Suspense } from "react";
import { PredictionsClient } from "@/components/match/match-route-clients";
import { MatchSectionSkeleton } from "@/components/states/view-states";

export default function PredictionsPage() {
  return (
    <Suspense fallback={<MatchSectionSkeleton rows={4} />}>
      <PredictionsClient />
    </Suspense>
  );
}
