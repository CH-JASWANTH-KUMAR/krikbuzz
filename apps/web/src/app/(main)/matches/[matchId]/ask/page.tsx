import { Suspense } from "react";
import { AskMatchClient } from "@/components/match/match-route-clients";
import { MatchSectionSkeleton } from "@/components/states/view-states";

export default function AskMatchPage() {
  return (
    <Suspense fallback={<MatchSectionSkeleton rows={4} />}>
      <AskMatchClient />
    </Suspense>
  );
}
