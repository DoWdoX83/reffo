import type { PartnerStatus } from "@reffo/types";
import { Badge, type BadgeTone } from "@reffo/ui";
import { getTranslations } from "next-intl/server";

const TONES: Record<PartnerStatus, BadgeTone> = {
  draft: "neutral",
  invited: "info",
  active: "success",
  archived: "neutral",
};

export async function PartnerStatusBadge({ status }: { status: PartnerStatus }) {
  const t = await getTranslations("partners.statuses");
  return (
    <Badge tone={TONES[status]} dot>
      {t(status)}
    </Badge>
  );
}
