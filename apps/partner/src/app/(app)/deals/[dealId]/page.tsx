import { Card, CardTitle } from "@reffo/ui";
import { formatMoney } from "@reffo/utils";
import { ArrowLeft, Receipt } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { CommissionBreakdown } from "@/components/commission-breakdown";
import { StageProgress } from "@/components/stage-progress";
import { StageBadge } from "@/components/stage-badge";
import { getDeal, getDealCommission } from "@/lib/api";

export const metadata: Metadata = { title: "Affaire" };

export default async function DealPage({ params }: PageProps<"/deals/[dealId]">) {
  const { dealId } = await params;
  const [deal, commission, t, tCommission, format] = await Promise.all([
    getDeal(dealId),
    getDealCommission(dealId),
    getTranslations("partnerDeals.detail"),
    getTranslations("dealCommission"),
    getFormatter(),
  ]);

  const rows: { label: string; value: string | null }[] = [
    { label: t("prospectName"), value: deal.prospectName },
    { label: t("prospectCompany"), value: deal.prospectCompany },
    { label: t("prospectEmail"), value: deal.prospectEmail },
    { label: t("prospectPhone"), value: deal.prospectPhone },
    { label: t("dealType"), value: deal.dealType },
    {
      label: t("amount"),
      value:
        deal.estimatedAmountMinor === null
          ? null
          : formatMoney(deal.estimatedAmountMinor, deal.currency),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/deals"
        className="text-fg-muted hover:text-fg inline-flex w-fit items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-fg-muted text-sm font-medium">
            {deal.reference} · {deal.organizationName}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">{deal.title}</h1>
          <p className="text-fg-muted text-sm">
            {t("submittedOn", {
              date: format.dateTime(new Date(deal.createdAt), { dateStyle: "long" }),
            })}
          </p>
        </div>
        <StageBadge name={deal.stageName} category={deal.stageCategory} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
        <Card className="flex flex-col gap-4 p-5">
          <CardTitle>{t("information")}</CardTitle>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
            {rows.map((row) => (
              <div key={row.label} className="flex flex-col gap-0.5">
                <dt className="text-fg-muted text-xs font-medium">{row.label}</dt>
                <dd className="text-sm break-words">{row.value ?? "—"}</dd>
              </div>
            ))}
          </dl>
          {deal.description && (
            <div className="border-border flex flex-col gap-1 border-t pt-4">
              <p className="text-fg-muted text-xs font-medium">{t("description")}</p>
              <p className="text-sm whitespace-pre-line">{deal.description}</p>
            </div>
          )}
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3 p-5">
            <CardTitle>{tCommission("title")}</CardTitle>
            {commission ? (
              <>
                <CommissionBreakdown commission={commission} />
                {commission.statement && (
                  <Link
                    href={`/payments/${commission.statement.periodMonth.slice(0, 7)}`}
                    className="border-border text-primary flex items-center gap-1.5 border-t pt-3 text-sm font-medium hover:underline"
                  >
                    <Receipt className="size-4" aria-hidden="true" />
                    {tCommission("statement", {
                      number: commission.statement.number,
                      date: format.dateTime(new Date(`${commission.statement.paidOn}T00:00:00Z`), {
                        dateStyle: "long",
                        timeZone: "UTC",
                      }),
                    })}
                  </Link>
                )}
              </>
            ) : (
              <p className="text-fg-muted text-sm">
                {tCommission(
                  deal.stageCategory === "won" || deal.stageCategory === "completed"
                    ? "none"
                    : "notSigned",
                )}
              </p>
            )}
          </Card>
          <Card className="flex flex-col gap-4 p-5">
            <CardTitle>{t("timeline")}</CardTitle>
            <StageProgress history={deal.history} />
          </Card>
        </div>
      </div>
    </div>
  );
}
