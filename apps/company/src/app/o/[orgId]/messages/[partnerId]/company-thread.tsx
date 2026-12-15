"use client";

import { MessageThread } from "@reffo/auth/messages";
import type { MessagesPage } from "@reffo/types";
import { Avatar, IconButton } from "@reffo/ui";
import { ArrowLeft, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo } from "react";
import {
  loadOlderMessagesAction,
  markMessagesReadAction,
  sendMessageAction,
} from "@/lib/message-actions";

export function CompanyThread({
  organizationId,
  partnerId,
  partnerName,
  partnerHref,
  initial,
  readOnly,
  notice,
}: {
  organizationId: string;
  partnerId: string;
  partnerName: string;
  /** Partner page, unavailable while the organization is read-only. */
  partnerHref: string | null;
  initial: MessagesPage;
  readOnly: string | null;
  notice: string | null;
}) {
  const t = useTranslations("messages");
  const actions = useMemo(
    () => ({
      send: (body: string) => sendMessageAction(organizationId, partnerId, body),
      loadOlder: (before: string) => loadOlderMessagesAction(organizationId, partnerId, before),
      markRead: () => markMessagesReadAction(organizationId, partnerId),
    }),
    [organizationId, partnerId],
  );

  return (
    <MessageThread
      app="company"
      partnerId={partnerId}
      counterpartName={partnerName}
      initial={initial}
      actions={actions}
      readOnly={readOnly}
      notice={notice}
      header={
        <div className="border-border flex h-16 shrink-0 items-center gap-3 border-b px-3 sm:px-5">
          <IconButton label={t("back")} asChild className="lg:hidden">
            <Link href={`/o/${organizationId}/messages`}>
              <ArrowLeft />
            </Link>
          </IconButton>
          <Avatar name={partnerName} />
          <span className="text-fg min-w-0 flex-1 truncate font-semibold">{partnerName}</span>
          {partnerHref && (
            <IconButton label={t("viewPartner")} asChild>
              <Link href={partnerHref}>
                <UserRound />
              </Link>
            </IconButton>
          )}
        </div>
      }
    />
  );
}
