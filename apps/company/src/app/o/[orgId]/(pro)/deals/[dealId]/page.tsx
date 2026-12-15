import { Avatar, Badge, Card, CardTitle } from "@reffo/ui";
import { formatMoney } from "@reffo/utils";
import { ArrowLeft, FileText, Receipt } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { CommissionBreakdown } from "@/components/commission-breakdown";
import { StageProgress } from "@/components/stage-progress";
import { getDeal, getOrganization, getPartnerBankAccount, listPipelineStages } from "@/lib/api";
import { ClientPaidDialog, UndoClientPaidButton } from "../client-paid-dialog";
import { StageSelect } from "../stage-select";
import { EditProspectDialog } from "./edit-prospect-dialog";

export async function generateMetadata({
  params,
}: PageProps<"/o/[orgId]/deals/[dealId]">): Promise<Metadata> {
  const { orgId, dealId } = await params;
  const deal = await getDeal(orgId, dealId);
  return { title: deal.reference };
}

export default async function DealPage({ params }: PageProps<"/o/[orgId]/deals/[dealId]">) {
  const { orgId, dealId } = await params;
  const [deal, organization, stages, t, tCommission, format] = await Promise.all([
    getDeal(orgId, dealId),
    getOrganization(orgId),
    listPipelineStages(orgId),
    getTranslations("deals.detail"),
    getTranslations("dealCommission"),
    getFormatter(),
  ]);
  const canUpdate = organization.permissions.includes("deals.update");
  const canEdit = canUpdate && organization.entitlements.access === "full";
  const canReadCommissions = organization.permissions.includes("commissions.read");
  const commission = deal.commission;
  const showBank =
    commission !== null &&
    commission.status !== "paid" &&
    organization.commissionPayoutMode === "off_platform" &&
    organization.permissions.includes("payments.read");
  const [bankAccount, tBank] = await Promise.all([
    showBank ? getPartnerBankAccount(orgId, deal.partnerId) : null,
    getTranslations("partnerBank"),
  ]);
  const canApprove =
    organization.permissions.includes("commissions.approve") &&
    organization.entitlements.access !== "suspended";
  const day = (value: string) =>
    format.dateTime(new Date(`${value.slice(0, 10)}T00:00:00Z`), {
      dateStyle: "long",
      timeZone: "UTC",
    });
  const signed = ["won", "completed"].includes(
    stages.find((s) => s.id === deal.stageId)?.category ?? "",
  );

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
    ...(deal.finalAmountMinor === null
      ? []
      : [{ label: t("finalAmount"), value: formatMoney(deal.finalAmountMinor, deal.currency) }]),
  ];

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={`/o/${orgId}/deals`}
        className="text-fg-muted hover:text-fg inline-flex w-fit items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-fg-muted text-sm font-medium">{deal.reference}</p>
            {deal.source === "partner" && <Badge tone="accent">{t("fromPartner")}</Badge>}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{deal.title}</h1>
          <p className="text-fg-muted text-sm">
            {t("createdOn", {
              date: format.dateTime(new Date(deal.createdAt), { dateStyle: "long" }),
            })}
          </p>
        </div>
        <StageSelect
          organizationId={orgId}
          dealId={deal.id}
          stageId={deal.stageId}
          stages={stages}
          currency={deal.currency}
          amountMinor={deal.finalAmountMinor ?? deal.estimatedAmountMinor}
          disabled={!canUpdate}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <CardTitle>{t("information")}</CardTitle>
              {canEdit && (
                <EditProspectDialog
                  organizationId={orgId}
                  dealId={deal.id}
                  prospect={{
                    name: deal.prospectName,
                    company: deal.prospectCompany,
                    email: deal.prospectEmail,
                    phone: deal.prospectPhone,
                  }}
                />
              )}
            </div>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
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

          <Card className="flex flex-col gap-3 p-5">
            <CardTitle>{t("partner")}</CardTitle>
            <Link
              href={`/o/${orgId}/partners/${deal.partnerId}`}
              className="flex w-fit items-center gap-2 text-sm font-medium hover:underline"
            >
              <Avatar name={deal.partnerName} size="sm" />
              {deal.partnerName}
            </Link>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          {canReadCommissions && (
            <Card className="flex flex-col gap-3 p-5">
              <CardTitle>{t("commission")}</CardTitle>
              {commission ? (
                <>
                  <CommissionBreakdown commission={commission} />
                  {commission.status === "pending" && (
                    <div className="border-border flex flex-col gap-3 border-t pt-3">
                      <p className="text-fg-muted text-sm">{tCommission("awaitingClient")}</p>
                      {canApprove && (
                        <div className="flex justify-end">
                          <ClientPaidDialog
                            organizationId={orgId}
                            dealId={deal.id}
                            signedOn={commission.createdAt.slice(0, 10)}
                            amount={formatMoney(commission.amountMinor, commission.currency)}
                          />
                        </div>
                      )}
                    </div>
                  )}
                  {commission.status === "payable" &&
                    commission.clientPaidOn &&
                    !commission.statement && (
                      <div className="border-border flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
                        <p className="text-fg-muted">
                          {tCommission("clientPaidOn", {
                            date: day(commission.clientPaidOn),
                            month: format.dateTime(
                              new Date(`${commission.clientPaidOn.slice(0, 7)}-01T00:00:00Z`),
                              { month: "long", year: "numeric", timeZone: "UTC" },
                            ),
                          })}
                        </p>
                        {canApprove && (
                          <UndoClientPaidButton organizationId={orgId} dealId={deal.id} />
                        )}
                      </div>
                    )}
                  {commission.statement && (
                    <Link
                      href={`/o/${orgId}/payments/${commission.statement.id}`}
                      className="border-border text-primary flex items-center gap-1.5 border-t pt-3 text-sm font-medium hover:underline"
                    >
                      <Receipt className="size-4" aria-hidden="true" />
                      {tCommission("statement", {
                        number: commission.statement.number,
                        date: format.dateTime(
                          new Date(`${commission.statement.paidOn}T00:00:00Z`),
                          {
                            dateStyle: "long",
                            timeZone: "UTC",
                          },
                        ),
                      })}
                    </Link>
                  )}
                </>
              ) : (
                <p className="text-fg-muted text-sm">
                  {tCommission(signed ? "none" : "notSigned")}
                </p>
              )}
            </Card>
          )}

          {showBank && (
            <Card className="flex flex-col gap-3 p-5">
              <CardTitle>{tBank("title")}</CardTitle>
              {bankAccount ? (
                <a
                  href={`/o/${orgId}/partners/${deal.partnerId}/rib`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-control border-border hover:bg-surface-muted flex items-center gap-3 border p-3 text-sm transition-colors"
                >
                  <FileText className="text-fg-muted size-5 shrink-0" aria-hidden="true" />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-primary font-medium">{tBank("document")}</span>
                    <span className="text-fg-muted truncate text-xs">
                      {bankAccount.documentName}
                    </span>
                  </span>
                </a>
              ) : (
                <p className="text-fg-muted text-sm">{tBank("missing")}</p>
              )}
            </Card>
          )}

          <Card className="flex flex-col gap-4 p-5">
            <CardTitle>{t("timeline")}</CardTitle>
            <StageProgress history={deal.history} />
          </Card>
        </div>
      </div>
    </div>
  );
}
