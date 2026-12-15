import { Coins } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

/** Site-wide strip once the organization has full access but has not chosen how it pays commissions. */
export async function CommissionSetupBanner({ organizationId }: { organizationId: string }) {
  const t = await getTranslations("dashboard.commissionSetup");
  return (
    <div
      role="status"
      className="bg-primary text-on-primary flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2.5 text-center text-sm"
    >
      <span className="inline-flex items-center gap-2">
        <Coins className="size-4 shrink-0" aria-hidden="true" />
        <strong className="font-semibold">{t("title")}</strong>
      </span>
      <Link
        href={`/o/${organizationId}/commissions`}
        className="rounded-pill bg-surface text-primary-fg-soft hover:bg-surface-hover px-3 py-1 text-xs font-semibold"
      >
        {t("cta")}
      </Link>
    </div>
  );
}
