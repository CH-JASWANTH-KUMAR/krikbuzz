import { notFound } from "next/navigation";
import { PredictionsPanel } from "@/components/predictions/predictions-panel";
import { getSampleMatchById, SAMPLE_PREDICTIONS } from "@/lib/mocks/fixtures";

export default async function PredictionsPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const match = getSampleMatchById(matchId);
  if (!match) notFound();

  return (
    <PredictionsPanel
      predictions={SAMPLE_PREDICTIONS.filter((p) => p.matchId === match.id || match.id === "demo")}
    />
  );
}
