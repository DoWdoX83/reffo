"use client";

import { MessageThread } from "@reffo/auth/messages";
import type { MessagesPage } from "@reffo/types";
import { Avatar, IconButton } from "@reffo/ui";
import { ArrowLeft, Building2 } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo } from "react";
import {
  loadOlderMessagesAction,
  markMessagesReadAction,
  sendMessageAction,
} from "@/lib/message-actions";

export function PartnerThread({
  partnerId,
  companyName,
  initial,
}: {
  partnerId: string;
  companyName: string;
  initial: MessagesPage;
}) {
  const t = useTranslations("messages");
  const actions = useMemo(
    () => ({
      send: (body: string) => sendMessageAction(partnerId, body),
      loadOlder: (before: string) => loadOlderMessagesAction(partnerId, before),
      markRead: () => markMessagesReadAction(partnerId),
    }),
    [partnerId],
  );

  return (
    <MessageThread
      app="partner"
      partnerId={partnerId}
      counterpartName={companyName}
      initial={initial}
      actions={actions}
      header={
        <div className="border-border flex h-16 shrink-0 items-center gap-3 border-b px-3 sm:px-5">
          <IconButton label={t("back")} asChild className="lg:hidden">
            <Link href="/messages">
              <ArrowLeft />
            </Link>
          </IconButton>
          <Avatar name={companyName} />
          <span className="text-fg min-w-0 flex-1 truncate font-semibold">{companyName}</span>
          <IconButton label={t("viewCompany")} asChild>
            <Link href={`/companies/${partnerId}`}>
              <Building2 />
            </Link>
          </IconButton>
        </div>
      }
    />
  );
}
