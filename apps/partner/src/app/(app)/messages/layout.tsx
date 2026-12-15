import { ConversationList, InboxLayout } from "@reffo/auth/messages";
import { InboxSkeleton } from "@reffo/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { listConversations } from "@/lib/api";

export const metadata: Metadata = { title: "Messages" };

async function Inbox() {
  const [conversations, t] = await Promise.all([listConversations(), getTranslations("messages")]);
  return (
    <ConversationList
      app="partner"
      basePath="/messages"
      emptyText={t("emptyText.partner")}
      initial={conversations.map((c) => ({
        partnerId: c.partnerId,
        name: c.organizationName,
        last: c.last,
        unread: c.unread,
      }))}
    />
  );
}

export default function MessagesLayout({ children }: { children: ReactNode }) {
  return (
    <InboxLayout
      inbox={
        <Suspense fallback={<InboxSkeleton />}>
          <Inbox />
        </Suspense>
      }
    >
      {children}
    </InboxLayout>
  );
}
