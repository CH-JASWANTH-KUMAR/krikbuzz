import { notFound } from "next/navigation";
import { FanZoneChat } from "@/components/fan-zone/fan-zone-chat";
import { getSampleMatchById, SAMPLE_CHAT_MESSAGES } from "@/lib/mocks/fixtures";

export default async function FanZonePage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const match = getSampleMatchById(matchId);
  if (!match) notFound();

  return <FanZoneChat initialMessages={SAMPLE_CHAT_MESSAGES} />;
}
