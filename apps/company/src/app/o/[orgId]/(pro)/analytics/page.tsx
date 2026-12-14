import { ANALYTICS_PERIODS, type AnalyticsPeriod } from "@reffo/types";
import { Alert, cn } from "@reffo/ui";
import { formatMoneyShort } from "@reffo/utils";
import {
  BriefcaseBusiness,
  CircleCheck,
  Clock,
  Coins,
  Percent,
  PiggyBank,
  ReceiptText,
  Target,
} from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { getAnalytics, getOrganization } from "@/lib/api";
import { DealsByMonth, Funnel, RevenueByMonth, TopPartners } from "./charts";

export const metadata: Metadata = { title: "Statistiques" };

function trend(current: number, previous: number | null) {
  if (previous === null || previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

function isPeriod(value: unknown): value is AnalyticsPeriod {
  return typeof value === "string" && (ANALYTICS_PERIODS as readonly string[]).includes(value);
}

export default async function AnalyticsPage({
  params,
  searchParams,
}: PageProps<"/o/[orgId]/analytics">) {
  const { orgId } = await params;
  const { period: rawPeriod } = await searchParams;
  const period: AnalyticsPeriod = isPeriod(rawPeriod) ? rawPeriod : "12m";
  const [organization, t] = await Promise.all([
    getOrganization(orgId),
    getTranslations("analytics"),
  ]);

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-fg-muted">{t("description")}</p>
      </div>
      <nav
        aria-label={t("periodLabel")}
        className="rounded-control border-border bg-surface flex max-w-full gap-0.5 overflow-x-auto border p-1"
      >
        {ANALYTICS_PERIODS.map((value) => (
          <Link
            key={value}
            href={`/o/${orgId}/analytics${value === "12m" ? "" : `?period=${value}`}`}
            aria-current={value === period ? "page" : undefined}
            scroll={false}
            className={cn(
              "shrink-0 rounded-[0.5rem] px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
              value === period
                ? "bg-surface-muted text-fg"
                : "text-fg-muted hover:text-fg hover:bg-surface-muted/60",
            )}
          >
            {t(`periods.${value}`)}
          </Link>
        ))}
      </nav>
    </div>
  );

  if (!organization.permissions.includes("deals.read")) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Alert tone="info">{t("restricted")}</Alert>
      </div>
    );
  }

  const data = await getAnalytics(orgId, period);
  const currency = organization.defaultCurrency;
  const closed = data.signed + data.lost;
  const conversion = closed > 0 ? Math.round((data.signed / closed) * 100) : null;
  const averageDeal = data.signed > 0 ? Math.round(data.revenueMinor / data.signed) : null;
  const trendHint = period === "all" ? undefined : t("trendHint");
  const commissions = data.commissions;
  const costRatio =
    commissions && data.revenueMinor > 0
      ? Math.round((commissions.totalMinor / data.revenueMinor) * 1000) / 10
      : null;

  return (
    <div className="flex flex-col gap-6">
      {header}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard
          label={t("kpi.received")}
          icon={BriefcaseBusiness}
          value={data.received}
          trend={trend(data.received, data.receivedPrev)}
          trendHint={trendHint}
        />
        <KpiCard
          label={t("kpi.signed")}
          icon={CircleCheck}
          value={data.signed}
          trend={trend(data.signed, data.signedPrev)}
          trendHint={trendHint}
        />
        <KpiCard
          label={t("kpi.conversion")}
          icon={Target}
          value={conversion === null ? "—" : `${conversion} %`}
        />
        <KpiCard
          label={t("kpi.revenue")}
          icon={Coins}
          tone="accent"
          value={formatMoneyShort(data.revenueMinor, currency)}
          trend={trend(data.revenueMinor, data.revenuePrevMinor)}
          trendHint={trendHint}
        />
        <KpiCard
          label={t("kpi.averageDeal")}
          icon={ReceiptText}
          value={averageDeal === null ? "—" : formatMoneyShort(averageDeal, currency)}
        />
        <KpiCard
          label={t("kpi.timeToSign")}
          icon={Clock}
          value={
            data.avgDaysToSign === null
              ? "—"
              : t("kpi.days", { count: Math.round(data.avgDaysToSign) })
          }
        />
        {commissions && (
          <>
            <KpiCard
              label={t("kpi.commissions")}
              icon={PiggyBank}
              value={formatMoneyShort(commissions.totalMinor, currency)}
              trend={trend(commissions.totalMinor, commissions.prevMinor)}
              trendHint={trendHint}
            />
            <KpiCard
              label={t("kpi.costRatio")}
              icon={Percent}
              value={
                costRatio === null
                  ? "—"
                  : `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(costRatio)} %`
              }
            />
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <DealsByMonth monthly={data.monthly} />
        <RevenueByMonth monthly={data.monthly} currency={currency} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <TopPartners
          partners={data.partners}
          activePartners={data.activePartners}
          currency={currency}
          partnersHref={`/o/${orgId}/partners`}
        />
        <Funnel
          funnel={data.funnel}
          openCount={data.openCount}
          openValueMinor={data.openValueMinor}
          currency={currency}
        />
      </div>
    </div>
  );
}
