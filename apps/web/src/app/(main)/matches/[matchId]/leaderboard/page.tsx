import { notFound } from "next/navigation";
import { LeaderboardTable } from "@/components/leaderboard/leaderboard-table";
import { getSampleMatchById, SAMPLE_LEADERBOARD } from "@/lib/mocks/fixtures";

export default async function LeaderboardPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const match = getSampleMatchById(matchId);
  if (!match) notFound();

  return <LeaderboardTable entries={SAMPLE_LEADERBOARD} />;
}
