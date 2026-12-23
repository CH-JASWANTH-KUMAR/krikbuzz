import { Suspense } from "react";
import { FanZoneClient } from "@/components/match/match-route-clients";
import { MatchSectionSkeleton } from "@/components/states/view-states";

export default function FanZonePage() {
  return (
    <Suspense fallback={<MatchSectionSkeleton rows={5} />}>
      <FanZoneClient />
    </Suspense>
  );
}
