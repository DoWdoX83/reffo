import type { PendingPartnerInvitation } from "@reffo/types";
import { Button, Card } from "@reffo/ui";
import { Building2, FileSignature } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

export function PendingInvitations({ invitations }: { invitations: PendingPartnerInvitation[] }) {
  const t = useTranslations("partnerHome.invitations");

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
          <Button asChild>
            <Link href={`/join/${invitation.id}`}>
              <FileSignature aria-hidden="true" />
              {t("review")}
            </Link>
          </Button>
        </Card>
      ))}
    </div>
  );
}
