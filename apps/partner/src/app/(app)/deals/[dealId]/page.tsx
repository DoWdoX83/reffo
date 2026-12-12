import type { StageCategory } from "@reffo/types";
import { Card, CardTitle, cn } from "@reffo/ui";
import { formatMoney } from "@reffo/utils";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { StageBadge } from "@/components/stage-badge";
import { getDeal } from "@/lib/api";

export const metadata: Metadata = { title: "Affaire" };

const DOTS: Record<StageCategory, string> = {
  new: "bg-accent",
  in_progress: "bg-accent",
  won: "bg-info",
  completed: "bg-success",
  lost: "bg-danger",
};

export default async function DealPage({ params }: PageProps<"/deals/[dealId]">) {
  const { dealId } = await params;
  const [deal, t, format] = await Promise.all([
    getDeal(dealId),
    getTranslations("partnerDeals.detail"),
    getFormatter(),
  ]);
  const history = [...deal.history].reverse();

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

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
        <Card className="flex flex-col gap-4 p-5">
          <CardTitle>{t("information")}</CardTitle>
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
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

        <Card className="flex flex-col gap-4 p-5">
          <CardTitle>{t("timeline")}</CardTitle>
          <ol className="flex flex-col">
            {history.map((event, index) => (
              <li key={`${event.at}-${index}`} className="relative flex gap-3 pb-5 last:pb-0">
                {index < history.length - 1 && (
                  <span
                    className="bg-border absolute top-3 left-[5px] h-full w-px"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={cn(
                    "ring-surface relative mt-1.5 size-[11px] shrink-0 rounded-full ring-4",
                    index === 0 ? DOTS[event.stageCategory] : "bg-border-strong",
                  )}
                  aria-hidden="true"
                />
                <div className="flex flex-col">
                  <span className={cn("text-sm", index === 0 && "font-semibold")}>
                    {event.stageName}
                  </span>
                  <span className="text-fg-muted text-xs">
                    {format.dateTime(new Date(event.at), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}
