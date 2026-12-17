import { serverApi } from "@reffo/auth/server";
import { Alert, Badge, Card, EmptyState } from "@reffo/ui";
import { Coins } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CommissionRuleSummary, CommissionTierList } from "@/components/commission-rule-summary";
import {
  getCommissionFeeSchedule,
  getCommissionMandate,
  getOrganization,
  listCommissionRules,
  syncCommissionMandate,
} from "@/lib/api";
import { CommissionMandateSection } from "./commission-mandate";
import { ArchiveRuleButton } from "./archive-rule-button";
import { PayoutModeCard } from "./payout-mode-card";
import { EditRuleButton, RuleDialog } from "./rule-dialog";

export const metadata: Metadata = { title: "Règles commissions" };

export default async function CommissionsPage({
  params,
  searchParams,
}: PageProps<"/o/[orgId]/commissions">) {
  const [{ orgId }, { mandate: mandateReturn, session_id: sessionId, checkout }] =
    await Promise.all([params, searchParams]);

  // Back from Stripe Checkout (subscribed from the free tier): pull the new state now.
  if (checkout === "success") {
    try {
      const api = await serverApi("company");
      await api.post(`organizations/${encodeURIComponent(orgId)}/billing/sync`);
    } catch {
      // The webhook will catch up; the page shows the last known state.
    }
  }

  const [organization, rules, schedule, t] = await Promise.all([
    getOrganization(orgId),
    listCommissionRules(orgId),
    getCommissionFeeSchedule(orgId),
    getTranslations("commissions"),
  ]);
  const viaReffo =
    organization.commissionPayoutMode === "stripe_connect" &&
    organization.permissions.includes("payments.read");
  if (viaReffo && mandateReturn === "success" && typeof sessionId === "string") {
    await syncCommissionMandate(orgId, sessionId).catch(() => undefined);
  }
  const mandate = viaReffo ? await getCommissionMandate(orgId) : null;
  const canManageMandate =
    organization.permissions.includes("payments.create") &&
    organization.entitlements.access === "full";
  const currency = organization.defaultCurrency;
  const canManage =
    organization.permissions.includes("commission_rules.manage") &&
    organization.entitlements.access === "full";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("title")}</h1>
          <p className="text-fg-muted">{t("subtitle")}</p>
        </div>
        {canManage && rules.length > 0 && <RuleDialog organizationId={orgId} currency={currency} />}
      </div>

      {checkout === "success" && !organization.entitlements.freeTier && (
        <Alert tone="success">{t("payoutMode.subscribe.success")}</Alert>
      )}

      <PayoutModeCard
        organizationId={orgId}
        mode={organization.commissionPayoutMode}
        canManage={canManage}
        freeTier={organization.entitlements.freeTier}
        subscription={
          organization.billing
            ? {
                offers: organization.billing.offers,
                currency: organization.billing.currency,
                canSubscribe: organization.permissions.includes("billing.manage"),
              }
            : undefined
        }
        devMode={process.env.NODE_ENV === "development"}
        schedule={schedule}
        collectionDay={organization.commissionCollectionDay}
        collectionDayNext={organization.commissionCollectionDayNext}
      >
        {viaReffo && (
          <CommissionMandateSection
            organizationId={orgId}
            mandate={mandate}
            canManage={canManageMandate}
          />
        )}
      </PayoutModeCard>

      {rules.length === 0 ? (
        <Card>
          <EmptyState
            icon={Coins}
            title={t("empty.title")}
            description={t("empty.description")}
            action={
              canManage ? <RuleDialog organizationId={orgId} currency={currency} /> : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {rules.map((rule) => (
            <Card key={rule.id} className="flex flex-col gap-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                  <h2 className="truncate font-semibold">{rule.name}</h2>
                  {rule.description && (
                    <p className="text-fg-muted line-clamp-2 text-sm">{rule.description}</p>
                  )}
                </div>
                <Badge>{t("version", { version: rule.version })}</Badge>
              </div>
              <p className="text-lg font-semibold tracking-tight">
                <CommissionRuleSummary rule={rule} />
              </p>
              {rule.tiered && <CommissionTierList tiered={rule.tiered} currency={rule.currency} />}
              {canManage && (
                <div className="mt-auto flex justify-end gap-1">
                  <EditRuleButton organizationId={orgId} currency={currency} rule={rule} />
                  <ArchiveRuleButton organizationId={orgId} ruleId={rule.id} name={rule.name} />
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
