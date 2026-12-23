import { notFound } from "next/navigation";
import { AskMatchPanel } from "@/components/ask-match/ask-match-panel";
import { getSampleMatchById } from "@/lib/mocks/fixtures";

export default async function AskMatchPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const match = getSampleMatchById(matchId);
  if (!match) notFound();

  return <AskMatchPanel match={match} />;
}
