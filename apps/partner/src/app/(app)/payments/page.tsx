import type { PayoutAccountStatus } from "@reffo/types";
import { Alert, Badge, type BadgeTone, Card, CardTitle, EmptyState } from "@reffo/ui";
import { formatMoney } from "@reffo/utils";
import { Banknote, ChevronRight, Landmark, Lock, ShieldCheck, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import {
  getBankAccount,
  getMe,
  getPayoutAccount,
  listCommissionStatements,
  syncPayoutAccount,
} from "@/lib/api";
import { BankAccountForm } from "./bank-account-form";
import { monthLabel, statementMonths } from "./months";
import { StripeButton } from "./stripe-button";

export const metadata: Metadata = { title: "Paiements" };

const STATUS_TONES: Record<PayoutAccountStatus, BadgeTone> = {
  not_started: "neutral",
  incomplete: "warning",
  pending_verification: "info",
  active: "success",
};

export default async function PaymentsPage({ searchParams }: PageProps<"/payments">) {
  const { onboarding } = await searchParams;
  const me = await getMe();
  const modes = me.partnerRelationships.map((r) => r.commissionPayoutMode);
  const showStripe = modes.includes("stripe_connect");
  // Off-platform is the default while a company has not chosen (Stripe is not available yet).
  const showBank = modes.length === 0 || modes.some((mode) => mode !== "stripe_connect");
  const offPlatformCompanies = me.partnerRelationships
    .filter((r) => r.commissionPayoutMode !== "stripe_connect")
    .map((r) => r.organizationName);
  const [account, bankAccount, statements, t, format] = await Promise.all([
    showStripe ? (onboarding === "return" ? syncPayoutAccount() : getPayoutAccount()) : null,
    showBank ? getBankAccount() : null,
    listCommissionStatements(),
    getTranslations("partnerPayments"),
    getFormatter(),
  ]);
  const months = statementMonths(statements);
  const hasCompanies = me.partnerRelationships.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-fg-muted">{t("subtitle")}</p>
      </div>

      {onboarding === "refresh" && <Alert tone="warning">{t("linkExpired")}</Alert>}
      {onboarding === "return" && account?.status === "active" && (
        <Alert tone="success">{t("activated")}</Alert>
      )}

      {showBank && (
        <Card className="flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="rounded-control bg-primary-soft text-primary-fg-soft flex size-10 shrink-0 items-center justify-center">
                <Landmark className="size-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <CardTitle>{t("bank.title")}</CardTitle>
                <p className="text-fg-muted max-w-xl text-sm">
                  {offPlatformCompanies.length > 0
                    ? t("bank.description", { companies: offPlatformCompanies.join(", ") })
                    : t("bank.descriptionGeneric")}
                </p>
              </div>
            </div>
            <Badge tone={bankAccount ? "success" : "warning"}>
              {t(bankAccount ? "bank.status.done" : "bank.status.missing")}
            </Badge>
          </div>
          <BankAccountForm account={bankAccount} />
          <div className="border-border text-fg-muted flex items-start gap-2 border-t pt-4 text-xs">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{t("bank.privacy")}</p>
          </div>
        </Card>
      )}

      {showStripe && account && (
        <Card className="flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="rounded-control bg-primary-soft text-primary-fg-soft flex size-10 shrink-0 items-center justify-center">
                <Wallet className="size-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <CardTitle>{t("account.title")}</CardTitle>
                <p className="text-fg-muted max-w-xl text-sm">{t(`account.${account.status}`)}</p>
              </div>
            </div>
            <Badge tone={STATUS_TONES[account.status]}>{t(`status.${account.status}`)}</Badge>
          </div>

          {account.status === "active" && (
            <div className="rounded-control border-border bg-surface-muted flex items-center gap-3 border px-4 py-3">
              <Landmark className="text-fg-muted size-5" aria-hidden="true" />
              <div className="text-sm">
                <p className="font-medium">{account.bankName ?? t("bankAccount")}</p>
                {account.bankLast4 && <p className="text-fg-muted">•••• {account.bankLast4}</p>}
              </div>
            </div>
          )}

          {!hasCompanies && account.status === "not_started" ? (
            <Alert tone="info">{t("needCompany")}</Alert>
          ) : (
            <div className="flex flex-wrap gap-2">
              {account.status === "not_started" && (
                <StripeButton kind="onboarding" label={t("actions.start")} />
              )}
              {account.status === "incomplete" && (
                <StripeButton kind="onboarding" label={t("actions.resume")} />
              )}
              {(account.status === "active" || account.status === "pending_verification") && (
                <StripeButton kind="dashboard" label={t("actions.dashboard")} variant="secondary" />
              )}
            </div>
          )}

          <div className="border-border text-fg-muted flex items-start gap-2 border-t pt-4 text-xs">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{t("security")}</p>
          </div>
        </Card>
      )}

      <Card className="flex flex-col gap-4 p-5">
        <CardTitle>{t("history.title")}</CardTitle>
        {months.length === 0 ? (
          <EmptyState
            icon={Banknote}
            title={t("history.emptyTitle")}
            description={t("history.emptyDescription")}
            className="py-8"
          />
        ) : (
          <ul className="divide-border flex flex-col divide-y">
            {months.map((month) => (
              <li key={month.key}>
                <Link
                  href={`/payments/${month.key}`}
                  className="hover:bg-surface-muted -mx-2 flex flex-wrap items-center gap-3 rounded-md px-2 py-3"
                >
                  <div className="flex min-w-40 flex-1 flex-col">
                    <p className="text-sm font-medium">{monthLabel(format, month.periodMonth)}</p>
                    <p className="text-fg-muted text-xs">
                      {t("history.line", {
                        count: month.dealCount,
                        companies: month.companies.join(", "),
                      })}
                    </p>
                  </div>
                  <div className="flex flex-col items-end">
                    {month.totals.map((total) => (
                      <p key={total.currency} className="text-sm font-semibold">
                        {formatMoney(total.amountMinor, total.currency)}
                      </p>
                    ))}
                  </div>
                  <Badge tone="success">{t("history.paid")}</Badge>
                  <ChevronRight className="text-fg-muted size-4" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
