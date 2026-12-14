import type { DashboardDeal, StageCategory } from "@reffo/types";
import { Avatar, Badge, type BadgeTone, Card, CardTitle, EmptyState, cn } from "@reffo/ui";
import { formatMoneyShort } from "@reffo/utils";
import { ArrowRight, BriefcaseBusiness } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

const STAGE_TONES: Record<StageCategory, BadgeTone> = {
  new: "accent",
  in_progress: "accent",
  won: "info",
  completed: "success",
  lost: "danger",
};

export async function RecentDeals({
  deals,
  seeAllHref,
  dealsBaseHref,
  redacted,
}: {
  deals: DashboardDeal[];
  seeAllHref: string;
  /** Rows link to `${dealsBaseHref}/${deal.id}`. */
  dealsBaseHref: string;
  redacted?: boolean;
}) {
  const t = await getTranslations("dashboard.recent");

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <CardTitle>{t("title")}</CardTitle>
        {!redacted && (
          <Link
            href={seeAllHref}
            className="text-primary-fg-soft inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap hover:underline"
          >
            {t("seeAll")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        )}
      </div>

      {deals.length === 0 ? (
        <EmptyState
          icon={BriefcaseBusiness}
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          className="flex-1 justify-center py-8"
        />
      ) : (
        <div className="-mx-5 max-h-96 min-h-0 flex-1 overflow-auto">
          <table className="w-full text-sm sm:min-w-[560px]">
            <thead className="bg-surface sticky top-0 z-10">
              <tr className="text-fg-muted border-border border-b text-left text-xs">
                <th className="py-2 pr-3 pl-5 font-medium">{t("deal")}</th>
                <th className="px-3 py-2 font-medium max-sm:hidden max-sm:px-2">{t("partner")}</th>
                <th className="px-3 py-2 font-medium max-sm:px-2">{t("status")}</th>
                <th className="py-2 pr-5 pl-3 text-right font-medium">{t("commission")}</th>
              </tr>
            </thead>
            <tbody
              className={cn(redacted && "blur-[6px] select-none")}
              aria-hidden={redacted || undefined}
            >
              {deals.map((deal) => (
                <tr
                  key={deal.id}
                  className={cn(
                    "border-border border-b last:border-b-0",
                    !redacted && "hover:bg-surface-muted/60 relative transition-colors",
                  )}
                >
                  <td className="py-3 pr-3 pl-5">
                    <div className="flex items-center gap-3">
                      <span className="rounded-control bg-surface-muted text-fg-muted flex size-8 shrink-0 items-center justify-center max-sm:hidden">
                        <BriefcaseBusiness className="size-4" aria-hidden="true" />
                      </span>
                      <div className="max-w-28 min-w-0 sm:max-w-none">
                        {redacted ? (
                          <p className="truncate font-semibold">{deal.reference}</p>
                        ) : (
                          <Link
                            href={`${dealsBaseHref}/${deal.id}`}
                            className="block truncate font-semibold after:absolute after:inset-0"
                          >
                            {deal.reference}
                          </Link>
                        )}
                        <p className="text-fg-muted truncate text-xs">
                          {deal.dealType ?? deal.title}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 max-sm:hidden max-sm:px-2">
                    <div className="flex items-center gap-2">
                      <Avatar name={deal.partnerName} size="sm" />
                      <span className="truncate">{deal.partnerName}</span>
                    </div>
                  </td>
                  <td className="px-3 py-3 max-sm:px-2">
                    <Badge tone={STAGE_TONES[deal.stageCategory]}>{deal.stageName}</Badge>
                  </td>
                  <td className="tabular py-3 pr-5 pl-3 text-right font-semibold">
                    {deal.commissionMinor === null
                      ? "—"
                      : formatMoneyShort(deal.commissionMinor, deal.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
