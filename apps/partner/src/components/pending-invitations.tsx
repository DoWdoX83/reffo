"use client";

import type { PendingPartnerInvitation } from "@reffo/types";
import { Button, Card, toast } from "@reffo/ui";
import { Building2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { acceptPendingInvitationAction } from "@/lib/actions";

export function PendingInvitations({ invitations }: { invitations: PendingPartnerInvitation[] }) {
  const t = useTranslations("partnerHome.invitations");
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const accept = (id: string) => {
    setPendingId(id);
    startTransition(async () => {
      const result = await acceptPendingInvitationAction(id);
      setPendingId(null);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(t("accepted"));
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {invitations.map((invitation) => (
        <Card
          key={invitation.id}
          className="border-primary/30 bg-primary-soft/40 flex flex-wrap items-center gap-4 p-4"
        >
          <span className="rounded-control bg-surface text-primary-fg-soft flex size-10 shrink-0 items-center justify-center">
            <Building2 className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              {t("title", { organization: invitation.organizationName })}
            </p>
            <p className="text-fg-muted text-sm">{t("description")}</p>
          </div>
          <Button
            onClick={() => accept(invitation.id)}
            disabled={pendingId !== null}
            loading={pendingId === invitation.id}
          >
            {t("accept")}
          </Button>
        </Card>
      ))}
    </div>
  );
}
