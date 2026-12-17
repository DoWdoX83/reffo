import { Alert, Button, Card, CardHeader, CardTitle, StatCard } from "@reffo/ui";
import type { ProspectingOverview } from "@reffo/types";
import { Building2, Mail, MousePointerClick, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { PageHeader } from "@/components/page";
import { getProspectingOverview } from "@/lib/api";
import { date, dateTime, money } from "@/lib/format";
import { CampaignBadge, RunBadge } from "./badges";
import { RunNowButton } from "./run-now-button";

export const metadata: Metadata = { title: "Prospection IA" };

const TONE: Record<ProspectingOverview["status"], "info" | "success" | "warning" | "danger"> = {
  disabled: "warning",
  suspended: "danger",
  idle: "info",
  simulation: "info",
  running: "success",
  paused: "warning",
  outside_hours: "info",
};

export default async function ProspectingPage() {
  const [o, t, tp] = await Promise.all([
    getProspectingOverview(),
    getTranslations("admin.prospecting.overview"),
    getTranslations("admin.prospecting"),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={tp("title")} description={t("description")} actions={<RunNowButton />} />

      <Alert tone={TONE[o.status]} title={t(`status.${o.status}`)}>
        {o.statusReason}
      </Alert>

      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        {o.campaign ? (
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-fg-muted text-sm">{t("campaign")}</p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{o.campaign.name}</span>
              <CampaignBadge status={o.campaign.status} />
            </div>
            <p className="text-fg-muted text-sm">
              {date(o.campaign.startsOn)} → {date(o.campaign.endsOn)} · {o.campaign.sentCount}/
              {o.campaign.totalLimit}
            </p>
          </div>
        ) : (
          <p className="text-fg-muted text-sm">{t("noCampaign")}</p>
        )}
        <Button asChild variant="secondary">
          <Link href={o.campaign ? `/prospecting/campaigns/${o.campaign.id}` : "/prospecting/campaigns"}>
            {o.campaign ? t("openCampaign") : tp("tabs.campaigns")}
          </Link>
        </Button>
      </Card>

      <section className="flex flex-col gap-3">
        <h2 className="text-fg-muted text-sm font-medium">{t("companies")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard label={t("discovered")} value={o.companies.discovered} icon={Building2} />
          <StatCard label={t("analyzed")} value={o.companies.analyzed} />
          <StatCard label={t("qualified")} value={o.companies.qualified} />
          <StatCard label={t("manualReview")} value={o.companies.manualReview} />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-fg-muted text-sm font-medium">{t("emails")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6">
          <StatCard label={t("toReview")} value={o.emails.toReview} icon={Mail} />
          <StatCard label={t("sentToday")} value={o.emails.sentToday} />
          <StatCard label={t("sentCampaign")} value={o.emails.sentCampaign} />
          <StatCard label={t("failed")} value={o.emails.failed} />
          <StatCard label={t("replies")} value={o.emails.replies} />
          <StatCard label={t("unsubscribes")} value={o.emails.unsubscribes} />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-fg-muted text-sm font-medium">{t("funnel")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          <StatCard label={t("visits")} value={o.funnel.visits} icon={MousePointerClick} />
          <StatCard label={t("signups")} value={o.funnel.signups} />
          <StatCard label={t("trials")} value={o.funnel.trials} />
          <StatCard label={t("subscriptions")} value={o.funnel.subscriptions} />
          <StatCard label={t("mrr")} value={money(o.funnel.mrrMinor)} icon={TrendingUp} />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden p-0">
          <CardHeader className="px-5 pt-5">
            <CardTitle>{t("usage")}</CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="text-fg-muted border-border border-b text-left text-xs">
                  <th className="px-5 py-2.5 font-medium">{t("provider")}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t("today")}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t("tokens")}</th>
                  <th className="px-3 py-2.5 text-right font-medium">{t("month")}</th>
                  <th className="px-5 py-2.5 text-right font-medium">{t("campaignUsage")}</th>
                </tr>
              </thead>
              <tbody>
                {o.usage.map((u) => (
                  <tr key={u.provider} className="border-border border-b last:border-b-0">
                    <td className="px-5 py-3">
                      <span className="font-medium">{u.provider}</span>
                      {u.blockedUntil && (
                        <span className="text-danger-fg block text-xs">
                          {t("blockedUntil", { date: dateTime(u.blockedUntil) })}
                        </span>
                      )}
                    </td>
                    <td className="tabular px-3 py-3 text-right">
                      {u.today.requests}/{u.today.limit ?? "∞"}
                    </td>
                    <td className="tabular px-3 py-3 text-right">{u.today.tokens || "—"}</td>
                    <td className="tabular px-3 py-3 text-right">
                      {u.month ? `${u.month.requests}/${u.month.limit ?? "∞"}` : "—"}
                    </td>
                    <td className="tabular px-5 py-3 text-right">
                      {u.campaign ? `${u.campaign.requests}/${u.campaign.limit ?? "∞"}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1">
            <p className="text-fg-muted text-sm">{t("lastRun")}</p>
            {o.lastRun ? (
              <div className="flex flex-wrap items-center gap-2">
                <RunBadge status={o.lastRun.status} />
                <span className="text-sm">{dateTime(o.lastRun.startedAt)}</span>
              </div>
            ) : (
              <span className="text-sm">{t("never")}</span>
            )}
            {o.lastRun?.error && <p className="text-danger-fg text-xs">{o.lastRun.error}</p>}
          </div>
          <div className="flex flex-col gap-1">
            <p className="text-fg-muted text-sm">{t("nextRun")}</p>
            <span className="text-sm">{o.nextRunAt ? dateTime(o.nextRunAt) : "—"}</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
