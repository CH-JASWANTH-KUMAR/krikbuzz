import { notFound } from "next/navigation";
import { ScorecardView } from "@/components/scoreboard/scorecard-view";
import { getSampleMatchById } from "@/lib/mocks/fixtures";

export default async function ScorecardPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const match = getSampleMatchById(matchId);
  if (!match) notFound();

  return <ScorecardView match={match} />;
}
