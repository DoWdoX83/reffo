import { Avatar, Badge, Card, EmptyState } from "@reffo/ui";
import { formatMoney } from "@reffo/utils";
import { BriefcaseBusiness } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { getOrganization, listDeals, listPipelineStages } from "@/lib/api";
import { CommissionStatusBadge } from "@/components/commission-breakdown";
import { StageSelect } from "./stage-select";

export const metadata: Metadata = { title: "Affaires" };

export default async function DealsPage({ params }: PageProps<"/o/[orgId]/deals">) {
  const { orgId } = await params;
  const [organization, deals, stages, t, format] = await Promise.all([
    getOrganization(orgId),
    listDeals(orgId),
    listPipelineStages(orgId),
    getTranslations("deals"),
    getFormatter(),
  ]);
  const canUpdate = organization.permissions.includes("deals.update");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-fg-muted">{t("subtitle")}</p>
      </div>

      <Card className="flex flex-col gap-4 p-5">
        {deals.length === 0 ? (
          <EmptyState
            icon={BriefcaseBusiness}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
            className="py-10"
          />
        ) : (
          <>
            <p className="text-fg-muted text-sm">{t("count", { count: deals.length })}</p>
            <div className="-mx-5 -mb-5 max-h-[calc(100dvh-16rem)] overflow-auto border-t">
              <table className="w-full min-w-[900px] text-sm">
                <thead className="bg-surface sticky top-0 z-10">
                  <tr className="text-fg-muted border-border border-b text-left text-xs">
                    <th className="py-2 pr-3 pl-5 font-medium">{t("columns.deal")}</th>
                    <th className="px-3 py-2 font-medium">{t("columns.prospect")}</th>
                    <th className="px-3 py-2 font-medium">{t("columns.partner")}</th>
                    <th className="px-3 py-2 font-medium">{t("columns.stage")}</th>
                    <th className="px-3 py-2 font-medium">{t("columns.commission")}</th>
                    <th className="py-2 pr-5 pl-3 text-right font-medium">{t("columns.date")}</th>
                  </tr>
                </thead>
                <tbody>
                  {deals.map((deal) => (
                    <tr key={deal.id} className="border-border border-b last:border-b-0">
                      <td className="py-3 pr-3 pl-5">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/o/${orgId}/deals/${deal.id}`}
                            className="font-semibold hover:underline"
                          >
                            {deal.reference}
                          </Link>
                          {deal.source === "partner" && (
                            <Badge tone="accent">{t("fromPartner")}</Badge>
                          )}
                        </div>
                        <p className="text-fg-muted max-w-64 truncate text-xs">
                          {deal.dealType ? `${deal.dealType} · ${deal.title}` : deal.title}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <p className="truncate">{deal.prospectName}</p>
                        {deal.prospectCompany && (
                          <p className="text-fg-muted truncate text-xs">{deal.prospectCompany}</p>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <Link
                          href={`/o/${orgId}/partners/${deal.partnerId}`}
                          className="flex items-center gap-2 hover:underline"
                        >
                          <Avatar name={deal.partnerName} size="sm" />
                          <span className="truncate">{deal.partnerName}</span>
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        <StageSelect
                          organizationId={orgId}
                          dealId={deal.id}
                          stageId={deal.stageId}
                          stages={stages}
                          currency={deal.currency}
                          amountMinor={deal.finalAmountMinor ?? deal.estimatedAmountMinor}
                          disabled={!canUpdate}
                        />
                      </td>
                      <td className="px-3 py-3">
                        {deal.commission ? (
                          <div className="flex flex-col items-start gap-1">
                            <span className="font-medium whitespace-nowrap">
                              {formatMoney(deal.commission.amountMinor, deal.commission.currency)}
                            </span>
                            <CommissionStatusBadge status={deal.commission.status} />
                          </div>
                        ) : (
                          <span className="text-fg-subtle">—</span>
                        )}
                      </td>
                      <td className="text-fg-muted py-3 pr-5 pl-3 text-right whitespace-nowrap">
                        {format.dateTime(new Date(deal.createdAt), { dateStyle: "medium" })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
