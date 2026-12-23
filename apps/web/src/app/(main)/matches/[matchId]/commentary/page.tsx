import { notFound } from "next/navigation";
import { CommentaryFeed } from "@/components/commentary/commentary-feed";
import { getSampleMatchById } from "@/lib/mocks/fixtures";

export default async function CommentaryPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const match = getSampleMatchById(matchId);
  if (!match) notFound();

  return <CommentaryFeed balls={match.recentBalls} />;
}
