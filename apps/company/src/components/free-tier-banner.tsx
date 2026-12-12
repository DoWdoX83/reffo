import type { Entitlements } from "@reffo/types";
import { Gift } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

const DAY_MS = 86_400_000;

/** Site-wide strip during the free tier granted by reffo, until the company subscribes. */
export async function FreeTierBanner({
  organizationId,
  entitlements,
  canSubscribe,
}: {
  organizationId: string;
  entitlements: Entitlements;
  canSubscribe: boolean;
}) {
  if (!entitlements.freeTier || !entitlements.trialEndsAt) return null;
  const t = await getTranslations("entitlements");
  const days = Math.max(
    0,
    Math.floor((new Date(entitlements.trialEndsAt).getTime() - Date.now()) / DAY_MS),
  );
  return (
    <div
      role="status"
      className="bg-accent-soft text-accent-fg flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2.5 text-center text-sm"
    >
      <span className="inline-flex items-center gap-2">
        <Gift className="size-4 shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-semibold">{t("freeTier", { days })}</strong>
          {canSubscribe && <span className="opacity-90"> — {t("freeTierHint")}</span>}
        </span>
      </span>
      {canSubscribe && (
        <Link
          href={`/o/${organizationId}/billing`}
          className="rounded-pill bg-surface text-accent-fg hover:bg-surface-hover px-3 py-1 text-xs font-semibold"
        >
          {t("subscribe")}
        </Link>
      )}
    </div>
  );
}
