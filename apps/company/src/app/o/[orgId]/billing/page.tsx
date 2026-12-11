import { serverApi } from "@reffo/auth/server";
import type { BillingHistory, BillingInvoiceStatus } from "@reffo/types";
import {
  Alert,
  Badge,
  type BadgeTone,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
} from "@reffo/ui";
import { formatMoney } from "@reffo/utils";
import { Download, ExternalLink, Receipt } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { getBillingHistory, getOrganization } from "@/lib/api";
import { ManageButton, SubscribeForm } from "./billing-actions";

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
const INVOICE_TONES: Record<BillingInvoiceStatus, BadgeTone> = {
  paid: "success",
  open: "warning",
  uncollectible: "danger",
  void: "neutral",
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

      {checkout === "success" && <Alert tone="success">{t("checkoutSuccess")}</Alert>}
      {checkout === "canceled" && <Alert tone="info">{t("checkoutCanceled")}</Alert>}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>{t("plan")}</CardTitle>
            {subscribed ? (
              <Badge tone={STATUS_TONES[plan.status] ?? "neutral"} dot>
                {t.has(`status.${plan.status}`) ? t(`status.${plan.status}`) : plan.status}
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
            <p className="text-fg-muted">{t("notSubscribed")}</p>
          )}
        </CardContent>
      </Card>

      {!subscribed && (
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
              <div className="-mx-5 overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="text-fg-muted border-border border-b text-left text-xs">
                      <th className="py-2 pr-3 pl-5 font-medium">{t("invoices.date")}</th>
                      <th className="px-3 py-2 font-medium">{t("invoices.number")}</th>
                      <th className="px-3 py-2 font-medium">{t("invoices.period")}</th>
                      <th className="px-3 py-2 text-right font-medium">{t("invoices.amount")}</th>
                      <th className="px-3 py-2 font-medium">{t("invoices.status")}</th>
                      <th className="py-2 pr-5 pl-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {history.invoices.map((invoice) => (
                      <tr key={invoice.id} className="border-border border-b last:border-b-0">
                        <td className="py-3 pr-3 pl-5 whitespace-nowrap">
                          {date(invoice.createdAt)}
                        </td>
                        <td className="text-fg-muted px-3 py-3">{invoice.number ?? "—"}</td>
                        <td className="text-fg-muted px-3 py-3 whitespace-nowrap">
                          {invoice.periodStart && invoice.periodEnd
                            ? format.dateTimeRange(
                                new Date(invoice.periodStart),
                                new Date(invoice.periodEnd),
                                { dateStyle: "short" },
                              )
                            : "—"}
                        </td>
                        <td className="tabular px-3 py-3 text-right font-semibold whitespace-nowrap">
                          {formatMoney(invoice.totalMinor, invoice.currency)}
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone={INVOICE_TONES[invoice.status]}>
                            {t(`invoices.statuses.${invoice.status}`)}
                          </Badge>
                        </td>
                        <td className="py-3 pr-5 pl-3 text-right whitespace-nowrap">
                          {invoice.pdfUrl ? (
                            <Button asChild variant="ghost" size="sm">
                              <a href={invoice.pdfUrl} target="_blank" rel="noreferrer">
                                <Download aria-hidden="true" />
                                {t("invoices.download")}
                              </a>
                            </Button>
                          ) : invoice.hostedUrl ? (
                            <Button asChild variant="ghost" size="sm">
                              <a href={invoice.hostedUrl} target="_blank" rel="noreferrer">
                                <ExternalLink aria-hidden="true" />
                                {t("invoices.view")}
                              </a>
                            </Button>
                          ) : (
                            <Button variant="ghost" size="sm" disabled>
                              <Download aria-hidden="true" />
                              {t("invoices.download")}
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
