import { Suspense } from "react";
import { CommentaryClient } from "@/components/match/match-route-clients";
import { MatchSectionSkeleton } from "@/components/states/view-states";

export default function CommentaryPage() {
  return (
    <Suspense fallback={<MatchSectionSkeleton rows={6} />}>
      <CommentaryClient />
    </Suspense>
  );
}
