"use client";

import type { CommissionMandate } from "@reffo/types";
import { Alert, Badge, Button, toast } from "@reffo/ui";
import { ExternalLink, Landmark } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useTransition } from "react";
import { startCommissionMandateAction } from "./actions";

/** SEPA mandate used by reffo to debit the monthly commissions (payout mode via reffo). */
export function CommissionMandateSection({
  organizationId,
  mandate,
  canManage,
}: {
  organizationId: string;
  mandate: CommissionMandate | null;
  canManage: boolean;
}) {
  const t = useTranslations("commissions.mandate");
  const format = useFormatter();
  const [pending, startTransition] = useTransition();

  const open = () =>
    startTransition(async () => {
      const result = await startCommissionMandateAction(organizationId);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      window.location.assign(result.data.url);
    });

  const button = canManage && (
    <Button size="sm" variant={mandate ? "secondary" : "primary"} onClick={open} loading={pending}>
      <ExternalLink aria-hidden="true" />
      {t(mandate ? "replace" : "setup")}
    </Button>
  );

  if (!mandate) {
    return (
      <Alert tone="warning" className="flex flex-col gap-3">
        <span>{t("missing")}</span>
        {button && <span>{button}</span>}
      </Alert>
    );
  }

  return (
    <div className="rounded-control border-border flex flex-wrap items-center gap-3 border p-4 text-sm">
      <Landmark className="text-fg-muted size-4 shrink-0" aria-hidden="true" />
      <span className="flex min-w-40 flex-1 flex-col gap-0.5">
        <span className="font-medium">{t("account", { last4: mandate.bankLast4 ?? "····" })}</span>
        <span className="text-fg-muted text-xs">
          {t("signedOn", {
            date: format.dateTime(new Date(mandate.createdAt), { dateStyle: "long" }),
          })}
        </span>
      </span>
      <Badge tone="success">{t("active")}</Badge>
      {button}
    </div>
  );
}
