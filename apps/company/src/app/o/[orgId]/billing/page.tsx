import { serverApi } from "@reffo/auth/server";
import type { BillingHistory } from "@reffo/types";
import {
  Alert,
  Badge,
  type BadgeTone,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  Button,
  CardTitle,
  EmptyState,
} from "@reffo/ui";
import { formatMoney } from "@reffo/utils";
import { ArrowRight, Receipt } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { getBillingHistory, getOrganization } from "@/lib/api";
import { ManageButton, SubscribeForm } from "./billing-actions";
import { InvoicesTable } from "./invoices-table";

export const metadata: Metadata = { title: "Abonnement" };

const STATUS_TONES: Record<string, BadgeTone> = {
  trialing: "info",
  active: "success",
  past_due: "warning",
  unpaid: "danger",
  canceled: "neutral",
  incomplete: "warning",
  incomplete_expired: "danger",
  paused: "neutral",
};
const ENDED = new Set(["canceled", "incomplete_expired"]);

export default async function BillingPage({
  params,
  searchParams,
}: PageProps<"/o/[orgId]/billing">) {
  const { orgId } = await params;
  const { checkout } = await searchParams;

  // Back from Stripe Checkout: pull the new state now rather than waiting for the webhook.
  if (checkout === "success") {
    try {
      const api = await serverApi("company");
      await api.post(`organizations/${encodeURIComponent(orgId)}/billing/sync`);
    } catch {
      // The webhook will catch up; the page shows the last known state.
    }
  }

  const [organization, t, format] = await Promise.all([
    getOrganization(orgId),
    getTranslations("billing"),
    getFormatter(),
  ]);
  const { billing } = organization;
  const canManage = organization.permissions.includes("billing.manage");

  if (!billing) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <Alert tone="info">{t("noAccess")}</Alert>
      </div>
    );
  }

  const date = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "long" });
  const connected = billing.interval !== null;
  const subscribed = connected && !ENDED.has(billing.status);
  const plan = billing;
  const { license, freeTier, trialEndsAt } = organization.entitlements;
  const granted = license
    ? license.endsAt
      ? { kind: "license" as const, endsAt: license.endsAt }
      : { kind: "lifetimeLicense" as const, endsAt: null }
    : freeTier && trialEndsAt
      ? { kind: "freeTier" as const, endsAt: trialEndsAt }
      : null;

  // Invoices stay available after a subscription ended.
  let history: BillingHistory | null = null;
  if (connected) {
    try {
      history = await getBillingHistory(orgId);
    } catch {
      history = null;
    }
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("title")}</h1>
        <p className="text-fg-muted">{t("subtitle")}</p>
      </div>

      {granted && (
        <Alert
          tone="success"
          title={t(`granted.${granted.kind}.title`, {
            date: granted.endsAt ? date(granted.endsAt) : "",
          })}
        >
          {t(`granted.${granted.kind}.description`)}
        </Alert>
      )}
      {!granted && !connected && canManage && checkout !== "canceled" && (
        <Alert tone="info" title={t("welcome.title")}>
          {t("welcome.description")}
        </Alert>
      )}
      {checkout === "success" && (
        <Alert
          tone="success"
          action={
            subscribed && (
              <Button asChild size="sm">
                <Link href={`/o/${organization.id}`}>
                  {t("goToHome")}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            )
          }
        >
          {t("checkoutSuccess")}
        </Alert>
      )}
      {checkout === "canceled" && <Alert tone="info">{t("checkoutCanceled")}</Alert>}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>{t("plan")}</CardTitle>
            {subscribed ? (
              <Badge tone={STATUS_TONES[plan.status] ?? "neutral"} dot>
                {t.has(`status.${plan.status}`) ? t(`status.${plan.status}`) : plan.status}
              </Badge>
            ) : granted ? (
              <Badge tone={granted.kind === "freeTier" ? "info" : "success"} dot>
                {t(`granted.${granted.kind}.badge`)}
              </Badge>
            ) : (
              <Badge tone="neutral" dot>
                {t("status.none")}
              </Badge>
            )}
          </div>
          <CardDescription>{t("planDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm">
          {subscribed ? (
            <>
              <p className="text-lg font-semibold">
                {t(plan.interval === "year" ? "perYear" : "perMonth", {
                  amount: formatMoney(plan.amountMinor, billing.currency),
                })}
              </p>
              {history?.subscribedSince && (
                <p className="text-fg-muted">
                  {t("since", { date: date(history.subscribedSince) })}
                </p>
              )}
              {plan.nextPaymentAt && !plan.cancelAtPeriodEnd && (
                <p className="text-fg-muted">
                  {t("nextPayment", { date: date(plan.nextPaymentAt) })}
                </p>
              )}
              {plan.cancelAtPeriodEnd && <p className="text-fg-muted">{t("cancelScheduled")}</p>}
            </>
          ) : (
            <p className="text-fg-muted">
              {granted ? t(`granted.${granted.kind}.plan`) : t("notSubscribed")}
            </p>
          )}
        </CardContent>
      </Card>

      {!subscribed && granted?.kind !== "lifetimeLicense" && (
        <Card>
          <CardHeader>
            <CardTitle>{t("chooseTitle")}</CardTitle>
            <CardDescription>{t("chooseDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            {canManage ? (
              <SubscribeForm
                organizationId={organization.id}
                offers={billing.offers}
                currency={billing.currency}
              />
            ) : (
              <p className="text-fg-muted text-sm">{t("ownerOnly")}</p>
            )}
          </CardContent>
        </Card>
      )}

      {connected && (
        <Card>
          <CardHeader>
            <CardTitle>{t("invoices.title")}</CardTitle>
            <CardDescription>{t("invoices.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            {!history ? (
              <Alert tone="warning">{t("invoices.unavailable")}</Alert>
            ) : history.invoices.length === 0 ? (
              <EmptyState icon={Receipt} title={t("invoices.empty")} className="py-6" />
            ) : (
              <InvoicesTable invoices={history.invoices} />
            )}
          </CardContent>
        </Card>
      )}

      {connected && (
        <Card>
          <CardHeader>
            <CardTitle>{t("manage")}</CardTitle>
            <CardDescription>{t("manageDescription")}</CardDescription>
          </CardHeader>
          <CardContent>
            {canManage ? (
              <ManageButton organizationId={organization.id} />
            ) : (
              <p className="text-fg-muted text-sm">{t("ownerOnly")}</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
