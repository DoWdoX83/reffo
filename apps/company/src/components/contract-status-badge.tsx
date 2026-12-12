import type { ContractStatus } from "@reffo/types";
import { Badge, type BadgeTone } from "@reffo/ui";
import { useTranslations } from "next-intl";

const TONES: Record<ContractStatus, BadgeTone> = {
  awaiting_company: "warning",
  awaiting_partner: "info",
  signed: "success",
  voided: "neutral",
};

export function ContractStatusBadge({ status }: { status: ContractStatus }) {
  const t = useTranslations("contracts.status");
  return <Badge tone={TONES[status]}>{t(status)}</Badge>;
}
