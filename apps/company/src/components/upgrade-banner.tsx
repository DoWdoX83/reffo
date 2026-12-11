import { Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

/** Site-wide strip shown to organizations without an active subscription. */
export async function UpgradeBanner({ organizationId }: { organizationId: string }) {
  const t = await getTranslations("dashboard.upgrade");
  return (
    <div
      role="status"
      className="bg-primary text-on-primary flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2.5 text-center text-sm"
    >
      <span className="inline-flex items-center gap-2">
        <Sparkles className="size-4 shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-semibold">{t("title")}</strong>
          <span className="opacity-90"> — {t("description")}</span>
        </span>
      </span>
      <Link
        href={`/o/${organizationId}/billing`}
        className="rounded-pill bg-surface text-primary-fg-soft hover:bg-surface-hover px-3 py-1 text-xs font-semibold"
      >
        {t("seePlan")}
      </Link>
    </div>
  );
}
