import { Suspense } from "react";
import { LeaderboardClient } from "@/components/match/match-route-clients";
import { MatchSectionSkeleton } from "@/components/states/view-states";

export default function LeaderboardPage() {
  return (
    <Suspense fallback={<MatchSectionSkeleton rows={5} />}>
      <LeaderboardClient />
    </Suspense>
  );
}
