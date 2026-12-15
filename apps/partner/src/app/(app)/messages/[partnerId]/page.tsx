import { notFound } from "next/navigation";
import { getMe, getMessages } from "@/lib/api";
import { PartnerThread } from "./partner-thread";

export default async function ConversationPage({ params }: PageProps<"/messages/[partnerId]">) {
  const { partnerId } = await params;
  const [me, messages] = await Promise.all([getMe(), getMessages(partnerId)]);
  const relationship = me.partnerRelationships.find((r) => r.partnerId === partnerId);
  if (!relationship) notFound();

  return (
    <PartnerThread
      key={partnerId}
      partnerId={partnerId}
      companyName={relationship.organizationName}
      initial={messages}
    />
  );
}
