import type {
  CommissionCollection,
  CommissionCollectionStatus,
  CommissionDue,
  CommissionStatementSummary,
  CompanyDeal,
} from "@reffo/types";
import { Alert, Avatar, Badge, type BadgeTone, Card, CardTitle, EmptyState } from "@reffo/ui";
import { collectionFeeMinor, formatMoney } from "@reffo/utils";
import { ChevronRight, CreditCard, Landmark, Receipt } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import {
  getCommissionFeeSchedule,
  getCommissionMandate,
  getOrganization,
  listCommissionCollections,
  listCommissionDues,
  listCommissionStatements,
  listDeals,
} from "@/lib/api";
import { ClientPaidDialog } from "../(pro)/deals/client-paid-dialog";
import { PayMonthDialog } from "./pay-month-dialog";

export const metadata: Metadata = { title: "Paiements" };

const COLLECTION_TONES: Record<CommissionCollectionStatus, BadgeTone> = {
  processing: "info",
  succeeded: "success",
  failed: "danger",
};

function groupByMonth<T extends { periodMonth: string }>(items: T[]) {
  const groups = new Map<string, T[]>();
  for (const item of items)
    groups.set(item.periodMonth, [...(groups.get(item.periodMonth) ?? []), item]);
  return [...groups.entries()];
}

export default async function PaymentsPage({ params }: PageProps<"/o/[orgId]/payments">) {
  const { orgId } = await params;
  const [organization, t, format] = await Promise.all([
    getOrganization(orgId),
    getTranslations("commissionPayments"),
    getFormatter(),
  ]);
  const can = (permission: (typeof organization.permissions)[number]) =>
    organization.permissions.includes(permission);
  const [dues, deals, statements] = await Promise.all([
    can("commissions.read") ? listCommissionDues(orgId) : ([] as CommissionDue[]),
    can("commissions.read") && can("deals.read") ? listDeals(orgId) : ([] as CompanyDeal[]),
    can("payments.read") ? listCommissionStatements(orgId) : ([] as CommissionStatementSummary[]),
  ]);
  const viaReffo = organization.commissionPayoutMode === "stripe_connect" && can("payments.read");
  const [collections, mandate, schedule] = viaReffo
    ? await Promise.all([
        listCommissionCollections(orgId),
        getCommissionMandate(orgId),
        getCommissionFeeSchedule(orgId),
      ])
    : [[] as CommissionCollection[], null, null];
  const awaiting = deals.filter((deal) => deal.commission?.status === "pending");
  const canApprove =
    can("commissions.approve") && organization.entitlements.access !== "suspended";
  const mode = organization.commissionPayoutMode;
  const canPay = can("payments.create") && organization.entitlements.access === "full";

  const monthLabel = (periodMonth: string) => {
    const label = format.dateTime(new Date(`${periodMonth}T00:00:00Z`), {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    return label.charAt(0).toUpperCase() + label.slice(1);
  };
  const collectionDate = (periodMonth: string) => {
    const [year, month] = periodMonth.split("-").map(Number);
    const collectionDayFor = (y: number, m: number) => {
      const next = organization.commissionCollectionDayNext;
      const debitMonth = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
      return next && debitMonth >= next.from ? next.day : organization.commissionCollectionDay;
    };
    return format.dateTime(new Date(Date.UTC(year!, month!, collectionDayFor(year!, month!))), {
      dateStyle: "long",
      timeZone: "UTC",
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("title")}</h1>
        <p className="text-fg-muted">{t("subtitle")}</p>
      </div>

      {awaiting.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-semibold">{t("awaiting.title")}</h2>
            <p className="text-fg-muted text-sm">{t("awaiting.description")}</p>
          </div>
          <Card className="p-5">
            <ul className="divide-border flex flex-col divide-y">
              {awaiting.map((deal) => (
                <li
                  key={deal.id}
                  className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <Link
                    href={`/o/${orgId}/deals/${deal.id}`}
                    className="flex min-w-40 flex-1 flex-col hover:underline"
                  >
                    <span className="flex min-w-0 items-center gap-2 text-sm">
                      <span className="truncate font-medium">{deal.title}</span>
                      <Badge className="max-w-[50%] min-w-0 shrink">
                        <span className="truncate">
                          {deal.prospectCompany ?? deal.prospectName}
                        </span>
                      </Badge>
                    </span>
                    <span className="text-fg-muted text-xs">
                      {t("awaiting.line", {
                        reference: deal.reference,
                        partner: deal.partnerName,
                        date: format.dateTime(new Date(deal.commission!.createdAt), {
                          dateStyle: "medium",
                        }),
                      })}
                    </span>
                  </Link>
                  <p className="text-sm font-semibold">
                    {formatMoney(deal.commission!.amountMinor, deal.commission!.currency)}
                  </p>
                  <Badge>{t("awaiting.badge")}</Badge>
                  {canApprove && (
                    <ClientPaidDialog
                      organizationId={orgId}
                      dealId={deal.id}
                      signedOn={deal.commission!.createdAt.slice(0, 10)}
                      amount={formatMoney(deal.commission!.amountMinor, deal.commission!.currency)}
                    />
                  )}
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{t("dues.title")}</h2>
        {mode === null && canPay && dues.length > 0 && (
          <p className="text-fg-muted text-sm">
            {t.rich("dues.chooseMode", {
              link: (chunks) => (
                <Link
                  href={`/o/${orgId}/commissions`}
                  className="text-primary font-medium hover:underline"
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
        )}
        {viaReffo && !mandate && (
          <Alert tone="warning">
            {t.rich("dues.mandateMissing", {
              link: (chunks) => (
                <Link href={`/o/${orgId}/commissions`} className="font-medium underline">
                  {chunks}
                </Link>
              ),
            })}
          </Alert>
        )}
        {dues.length === 0 ? (
          <Card>
            <EmptyState
              icon={CreditCard}
              title={t("dues.empty.title")}
              description={t("dues.empty.description")}
            />
          </Card>
        ) : (
          groupByMonth(dues).map(([periodMonth, items]) => (
            <Card key={periodMonth} className="flex flex-col gap-3 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <CardTitle>{monthLabel(periodMonth)}</CardTitle>
                {mode === "stripe_connect" && (
                  <p className="text-fg-muted text-sm">
                    {t("dues.collectedOn", { date: collectionDate(periodMonth) })}
                    {schedule && (
                      <>
                        {" · "}
                        {t("dues.estimatedFee", {
                          amount: formatMoney(
                            collectionFeeMinor(
                              items.map((due) => due.amountMinor),
                              schedule,
                            ),
                            items[0]!.currency,
                          ),
                        })}
                      </>
                    )}
                  </p>
                )}
              </div>
              <ul className="divide-border flex flex-col divide-y">
                {items.map((due) => (
                  <li
                    key={`${due.partnerId}-${due.currency}`}
                    className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <Avatar name={due.partnerName} size="sm" />
                    <div className="flex min-w-40 flex-1 flex-col">
                      <p className="truncate text-sm font-medium">{due.partnerName}</p>
                      <p className="text-fg-muted text-xs">
                        {t("dealCount", { count: due.dealCount })}
                      </p>
                    </div>
                    <p className="text-sm font-semibold">
                      {formatMoney(due.amountMinor, due.currency)}
                    </p>
                    <Badge tone="warning">{t("toPay")}</Badge>
                    {canPay && mode === "off_platform" && (
                      <PayMonthDialog
                        organizationId={orgId}
                        due={due}
                        monthLabel={monthLabel(periodMonth)}
                      />
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          ))
        )}
      </section>

      {viaReffo && collections.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-semibold">{t("collections.title")}</h2>
            <p className="text-fg-muted text-sm">{t("collections.description")}</p>
          </div>
          <Card className="p-5">
            <ul className="divide-border flex flex-col divide-y">
              {collections.map((collection) => (
                <li
                  key={collection.id}
                  className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <Landmark className="text-fg-muted size-4 shrink-0" aria-hidden="true" />
                  <div className="flex min-w-40 flex-1 flex-col">
                    <p className="text-sm font-medium">{monthLabel(collection.periodMonth)}</p>
                    <p className="text-fg-muted text-xs">
                      {t("collections.line", {
                        count: collection.partnerCount,
                        commissions: formatMoney(collection.commissionsMinor, collection.currency),
                        fee: formatMoney(collection.feeMinor, collection.currency),
                      })}
                    </p>
                    {collection.status === "failed" && collection.failureReason && (
                      <p className="text-danger-fg text-xs">{collection.failureReason}</p>
                    )}
                  </div>
                  <p className="text-sm font-semibold">
                    {formatMoney(collection.totalMinor, collection.currency)}
                  </p>
                  <Badge tone={COLLECTION_TONES[collection.status]}>
                    {t(`collections.status.${collection.status}`)}
                  </Badge>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}

      {can("payments.read") && (
        <section className="flex flex-col gap-3">
          <h2 className="font-semibold">{t("history.title")}</h2>
          {statements.length === 0 ? (
            <Card>
              <EmptyState
                icon={Receipt}
                title={t("history.empty.title")}
                description={t("history.empty.description")}
              />
            </Card>
          ) : (
            groupByMonth(statements).map(([periodMonth, items]) => (
              <Card key={periodMonth} className="flex flex-col gap-3 p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <CardTitle>{monthLabel(periodMonth)}</CardTitle>
                  <p className="text-fg-muted text-sm">
                    {t("history.total", {
                      amount: formatMoney(
                        items.reduce((sum, s) => sum + s.totalMinor, 0),
                        items[0]!.currency,
                      ),
                    })}
                  </p>
                </div>
                <ul className="divide-border flex flex-col divide-y">
                  {items.map((statement) => (
                    <li key={statement.id}>
                      <Link
                        href={`/o/${orgId}/payments/${statement.id}`}
                        className="hover:bg-surface-muted -mx-2 flex flex-wrap items-center gap-3 rounded-md px-2 py-3"
                      >
                        <Avatar name={statement.partnerName ?? ""} size="sm" />
                        <div className="flex min-w-40 flex-1 flex-col">
                          <p className="truncate text-sm font-medium">{statement.partnerName}</p>
                          <p className="text-fg-muted text-xs">
                            {t("history.line", {
                              number: statement.number,
                              count: statement.dealCount,
                              date: format.dateTime(new Date(`${statement.paidOn}T00:00:00Z`), {
                                dateStyle: "medium",
                                timeZone: "UTC",
                              }),
                            })}
                          </p>
                        </div>
                        <p className="text-sm font-semibold">
                          {formatMoney(statement.totalMinor, statement.currency)}
                        </p>
                        <Badge tone="success">{t(`method.${statement.method}`)}</Badge>
                        <ChevronRight className="text-fg-muted size-4" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            ))
          )}
        </section>
      )}
    </div>
  );
}
