import type { PartnerDeal } from "@reffo/types";
import { BriefcaseBusiness } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { StageBadge } from "./stage-badge";

export async function DealsTable({
  deals,
  showCompany,
  className = "max-h-96",
}: {
  deals: PartnerDeal[];
  showCompany: boolean;
  className?: string;
}) {
  const [t, format] = await Promise.all([getTranslations("partnerDeals.table"), getFormatter()]);
  return (
    <div className={`-mx-5 min-h-0 flex-1 overflow-auto ${className}`}>
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-surface sticky top-0 z-10">
          <tr className="text-fg-muted border-border border-b text-left text-xs">
            <th className="py-2 pr-3 pl-5 font-medium">{t("deal")}</th>
            <th className="px-3 py-2 font-medium">{t("prospect")}</th>
            {showCompany && <th className="px-3 py-2 font-medium">{t("company")}</th>}
            <th className="px-3 py-2 font-medium">{t("status")}</th>
            <th className="py-2 pr-5 pl-3 text-right font-medium">{t("date")}</th>
          </tr>
        </thead>
        <tbody>
          {deals.map((deal) => (
            <tr
              key={deal.id}
              className="border-border hover:bg-surface-muted relative border-b last:border-b-0"
            >
              <td className="py-3 pr-3 pl-5">
                <div className="flex items-center gap-3">
                  <span className="rounded-control bg-surface-muted text-fg-muted flex size-8 shrink-0 items-center justify-center">
                    <BriefcaseBusiness className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <Link
                      href={`/deals/${deal.id}`}
                      className="truncate font-semibold after:absolute after:inset-0"
                    >
                      {deal.reference}
                    </Link>
                    <p className="text-fg-muted max-w-56 truncate text-xs">{deal.title}</p>
                  </div>
                </div>
              </td>
              <td className="px-3 py-3">
                <p className="truncate">{deal.prospectName}</p>
                {deal.prospectCompany && (
                  <p className="text-fg-muted truncate text-xs">{deal.prospectCompany}</p>
                )}
              </td>
              {showCompany && <td className="px-3 py-3">{deal.organizationName}</td>}
              <td className="px-3 py-3">
                <StageBadge name={deal.stageName} category={deal.stageCategory} />
              </td>
              <td className="text-fg-muted py-3 pr-5 pl-3 text-right whitespace-nowrap">
                {format.dateTime(new Date(deal.createdAt), { dateStyle: "medium" })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
