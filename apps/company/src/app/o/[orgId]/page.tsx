import { Alert, Button } from "@reffo/ui";
import { formatMoneyShort } from "@reffo/utils";
import { BriefcaseBusiness, ChartColumn, Layers, Sparkles, Users } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AddPartnerDialog } from "./(pro)/partners/add-partner-dialog";
import { CommissionsDonut } from "@/components/dashboard/commissions-donut";
import { GettingStarted } from "@/components/dashboard/getting-started";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { RecentDeals } from "@/components/dashboard/recent-deals";
import { SAMPLE_DASHBOARD } from "@/components/dashboard/sample-dashboard";
import {
  getCommissionMandate,
  getDashboard,
  getMe,
  getOrganization,
  hasFullAccess,
  listCommissionRules,
  listPartners,
} from "@/lib/api";
import { gettingStartedCookie } from "@/lib/getting-started";

export const metadata: Metadata = { title: "Accueil" };

function trend(current: number, previous: number) {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export default async function OrganizationHome({ params }: PageProps<"/o/[orgId]">) {
  const { orgId } = await params;
  const [me, organization, t] = await Promise.all([
    getMe(),
    getOrganization(orgId),
    getTranslations("dashboard"),
  ]);
  const locked = !hasFullAccess(organization);
  const can = (permission: (typeof organization.permissions)[number]) =>
    organization.permissions.includes(permission);

  // The SEPA mandate comes first: an organization that never subscribed starts on billing.
  if (
    locked &&
    organization.entitlements.access === "read_only" &&
    organization.billing?.interval === null &&
    can("billing.manage")
  ) {
    redirect(`/o/${orgId}/billing`);
  }

  const showGettingStarted = !locked && !(await cookies()).has(gettingStartedCookie(orgId));
  const checkMandate =
    showGettingStarted &&
    organization.commissionPayoutMode === "stripe_connect" &&
    can("payments.read");
  const [dashboard, rules, partners, mandate] = await Promise.all([
    locked ? SAMPLE_DASHBOARD : getDashboard(orgId),
    showGettingStarted && can("commission_rules.read") ? listCommissionRules(orgId) : null,
    showGettingStarted && can("partners.read") ? listPartners(orgId, { pageSize: 1 }) : null,
    checkMandate ? getCommissionMandate(orgId) : null,
  ]);
  const { deals, commissions } = dashboard;
  const currency = locked ? "EUR" : organization.defaultCurrency;
  const firstName = me.fullName?.split(" ")[0];
  const billingHref = `/o/${orgId}/billing`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {firstName ? t("greeting", { name: firstName }) : t("greetingFallback")}
          </h1>
          <p className="text-fg-muted">{t("subtitle")}</p>
        </div>
        {locked ? (
          <Button asChild>
            <Link href={billingHref}>
              <Sparkles aria-hidden="true" />
              {t("upgrade.cta")}
            </Link>
          </Button>
        ) : (
          can("partners.create") && (
            <AddPartnerDialog organizationId={orgId} label={t("newPartner")} />
          )
        )}
      </div>

      {showGettingStarted && rules && (
        <GettingStarted
          organizationId={orgId}
          currency={organization.defaultCurrency}
          hasCommissionRules={rules.length > 0}
          hasPartners={(partners?.meta.total ?? 0) > 0}
          payoutMode={organization.commissionPayoutMode}
          mandateMissing={checkMandate && !mandate}
          canManageRules={can("commission_rules.manage")}
          canCreatePartners={can("partners.create")}
        />
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard
          label={t("kpi.dealsInProgress")}
          icon={BriefcaseBusiness}
          value={deals ? deals.inProgress : "—"}
          redacted={locked}
        />
        <KpiCard
          label={t("kpi.commissionsToPay")}
          icon={Layers}
          value={commissions ? formatMoneyShort(commissions.toPayMinor, currency) : "—"}
          redacted={locked}
        />
        <KpiCard
          label={t("kpi.revenueYtd")}
          icon={ChartColumn}
          tone="accent"
          value={deals ? formatMoneyShort(deals.revenueYtdMinor, currency) : "—"}
          trend={deals ? trend(deals.revenueYtdMinor, deals.revenuePrevYtdMinor) : null}
          trendHint={t("kpi.trendHint")}
          redacted={locked}
        />
        <KpiCard
          label={t("kpi.activePartners")}
          icon={Users}
          value={dashboard.activePartners}
          redacted={locked}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {deals ? (
          <RecentDeals
            deals={deals.recent}
            seeAllHref={`/o/${orgId}/deals`}
            dealsBaseHref={`/o/${orgId}/deals`}
            redacted={locked}
          />
        ) : (
          <Alert tone="info">{t("restricted")}</Alert>
        )}
        {commissions ? (
          <CommissionsDonut
            paidMinor={commissions.ytd.paidMinor}
            toPayMinor={commissions.ytd.toPayMinor}
            pendingMinor={commissions.ytd.pendingMinor}
            currency={currency}
            redacted={locked}
          />
        ) : (
          <Alert tone="info">{t("restricted")}</Alert>
        )}
      </div>
    </div>
  );
}
