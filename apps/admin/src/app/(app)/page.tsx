import { Card, CardHeader, CardTitle, StatCard } from "@reffo/ui";
import {
  AlertTriangle,
  BriefcaseBusiness,
  Building2,
  Coins,
  Handshake,
  Landmark,
  TrendingUp,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { AccessBadge, PageHeader } from "@/components/page";
import { getOverview } from "@/lib/api";
import { date, money, month } from "@/lib/format";

export const metadata: Metadata = { title: "Vue d'ensemble" };

export default async function OverviewPage() {
  const [o, t] = await Promise.all([getOverview(), getTranslations("admin.overview")]);
  const maxSignups = Math.max(1, ...o.signups.map((s) => s.count));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("description")} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label={t("mrr")}
          value={money(o.mrrMinor)}
          icon={TrendingUp}
          hint={t("mrrHint")}
        />
        <StatCard
          label={t("organizations")}
          value={o.organizations.total}
          icon={Building2}
          hint={t("organizationsHint", {
            full: o.organizations.full,
            complimentary: o.organizations.complimentary,
            new: o.organizations.new30d,
          })}
        />
        <StatCard
          label={t("users")}
          value={o.users.total}
          icon={Users}
          hint={t("new30d", { count: o.users.new30d })}
        />
        <StatCard label={t("partners")} value={o.partners} icon={Handshake} />
        <StatCard
          label={t("deals")}
          value={o.deals.total}
          icon={BriefcaseBusiness}
          hint={t("dealsHint", { new: o.deals.new30d, signed: o.deals.signed30d })}
        />
        <StatCard
          label={t("signedRevenue")}
          value={money(o.deals.signedRevenue30dMinor)}
          icon={Coins}
          hint={t("last30d")}
        />
        <StatCard
          label={t("fees")}
          value={money(o.collections.fees30dMinor)}
          icon={Landmark}
          hint={t("feesHint", {
            commissions: money(o.collections.commissions30dMinor),
            total: money(o.collections.feesTotalMinor),
          })}
        />
        <StatCard
          label={t("watch")}
          value={o.organizations.readOnly + o.organizations.suspended + o.collections.failed30d}
          icon={AlertTriangle}
          hint={t("watchHint", {
            readOnly: o.organizations.readOnly,
            suspended: o.organizations.suspended,
            failed: o.collections.failed30d,
            processing: o.collections.processing,
          })}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="flex flex-col gap-4 p-5">
          <CardHeader className="p-0">
            <CardTitle>{t("signups")}</CardTitle>
          </CardHeader>
          <div className="flex h-48 items-end gap-1.5" role="img" aria-label={t("signups")}>
            {o.signups.map((s) => (
              <div
                key={s.month}
                className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
              >
                <span className="tabular text-fg-muted text-xs opacity-0 transition-opacity group-hover:opacity-100">
                  {s.count}
                </span>
                <div
                  className="bg-primary/80 group-hover:bg-primary w-full rounded-t-[4px] transition-colors"
                  style={{ height: `${Math.max(2, (s.count / maxSignups) * 100)}%` }}
                  title={`${month(s.month)} : ${s.count}`}
                />
                <span className="text-fg-subtle text-[10px] capitalize">
                  {month(s.month).slice(0, 3)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col gap-3 p-5">
          <CardHeader className="p-0">
            <CardTitle>{t("recent")}</CardTitle>
          </CardHeader>
          {o.recentOrganizations.length === 0 ? (
            <p className="text-fg-muted text-sm">{t("recentEmpty")}</p>
          ) : (
            <ul className="divide-border flex flex-col divide-y">
              {o.recentOrganizations.map((org) => (
                <li key={org.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 flex-col">
                    <Link
                      href={`/organizations/${org.id}`}
                      className="truncate text-sm font-medium hover:underline"
                    >
                      {org.name}
                    </Link>
                    <span className="text-fg-muted text-xs">{date(org.createdAt)}</span>
                  </div>
                  <AccessBadge access={org.access} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
