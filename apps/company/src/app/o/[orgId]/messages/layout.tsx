import { ConversationList, InboxLayout } from "@reffo/auth/messages";
import { InboxSkeleton } from "@reffo/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { listConversations, requireSettleAccess } from "@/lib/api";

export const metadata: Metadata = { title: "Messages" };

async function Inbox({ organizationId }: { organizationId: string }) {
  const [conversations, t] = await Promise.all([
    listConversations(organizationId),
    getTranslations("messages"),
  ]);
  return (
    <ConversationList
      app="company"
      basePath={`/o/${organizationId}/messages`}
      emptyText={t("emptyText.company")}
      initial={conversations.map((c) => ({
        partnerId: c.partnerId,
        name: c.partnerName,
        last: c.last,
        unread: c.unread,
      }))}
    />
  );
}

export default async function MessagesLayout({
  children,
  params,
}: LayoutProps<"/o/[orgId]/messages">) {
  const { orgId } = await params;
  const organization = await requireSettleAccess(orgId);
  if (!organization.permissions.includes("messages.access")) notFound();

  return (
    <InboxLayout
      inbox={
        <Suspense fallback={<InboxSkeleton />}>
          <Inbox organizationId={orgId} />
        </Suspense>
      }
    >
      {children}
    </InboxLayout>
  );
}
