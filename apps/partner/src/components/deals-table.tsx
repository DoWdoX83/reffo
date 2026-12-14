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
      <table className="w-full text-sm md:min-w-[640px]">
        <thead className="bg-surface sticky top-0 z-10">
          <tr className="text-fg-muted border-border border-b text-left text-xs">
            <th className="py-2 pr-3 pl-5 font-medium">{t("deal")}</th>
            <th className="px-3 py-2 font-medium max-md:hidden">{t("prospect")}</th>
            {showCompany && <th className="px-3 py-2 font-medium max-md:hidden">{t("company")}</th>}
            <th className="px-3 py-2 font-medium max-md:pr-5 max-md:text-right">{t("status")}</th>
            <th className="py-2 pr-5 pl-3 text-right font-medium max-md:hidden">{t("date")}</th>
          </tr>
        </thead>
        <tbody>
          {deals.map((deal) => {
            const date = format.dateTime(new Date(deal.createdAt), { dateStyle: "medium" });
            return (
              <tr
                key={deal.id}
                className="border-border hover:bg-surface-muted relative border-b last:border-b-0"
              >
                <td className="py-3 pr-3 pl-5">
                  <div className="flex items-center gap-3">
                    <span className="rounded-control bg-surface-muted text-fg-muted flex size-8 shrink-0 items-center justify-center max-sm:hidden">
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
                      <p className="text-fg-muted text-xs md:hidden">
                        {[deal.prospectName, showCompany && deal.organizationName, date]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 max-md:hidden">
                  <p className="truncate">{deal.prospectName}</p>
                  {deal.prospectCompany && (
                    <p className="text-fg-muted truncate text-xs">{deal.prospectCompany}</p>
                  )}
                </td>
                {showCompany && (
                  <td className="px-3 py-3 max-md:hidden">{deal.organizationName}</td>
                )}
                <td className="px-3 py-3 max-md:pr-5 max-md:text-right">
                  <StageBadge name={deal.stageName} category={deal.stageCategory} />
                </td>
                <td className="text-fg-muted py-3 pr-5 pl-3 text-right whitespace-nowrap max-md:hidden">
                  {date}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
