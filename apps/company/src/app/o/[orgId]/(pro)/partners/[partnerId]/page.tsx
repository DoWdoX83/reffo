import { Alert, Avatar, Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@reffo/ui";
import { ArrowLeft, Building2, FileText, MessagesSquare, User } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";
import { ContractStatusBadge } from "@/components/contract-status-badge";
import {
  getCommissionMandate,
  getOrganization,
  getPartner,
  getPartnerContract,
  listCommissionRules,
} from "@/lib/api";
import { PartnerStatusBadge } from "../partner-status";
import { DeletePartnerButton } from "./delete-partner-button";
import { InvitePartnerDialog } from "./invite-partner-dialog";

export async function generateMetadata({
  params,
}: PageProps<"/o/[orgId]/partners/[partnerId]">): Promise<Metadata> {
  const { orgId, partnerId } = await params;
  const partner = await getPartner(orgId, partnerId);
  return { title: partner.displayName };
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-6">
      <dt className="text-fg-muted text-sm">{label}</dt>
      <dd className="text-sm font-medium break-words sm:text-right">{children}</dd>
    </div>
  );
}

export default async function PartnerPage({
  params,
}: PageProps<"/o/[orgId]/partners/[partnerId]">) {
  const { orgId, partnerId } = await params;
  const [partner, organization, contract, t, tContract, format] = await Promise.all([
    getPartner(orgId, partnerId),
    getOrganization(orgId),
    getPartnerContract(orgId, partnerId),
    getTranslations("partners"),
    getTranslations("contracts"),
    getFormatter(),
  ]);
  const canInvite =
    !partner.hasAccount &&
    partner.status !== "archived" &&
    organization.permissions.includes("invitations.manage") &&
    organization.entitlements.access === "full";
  const mandateMissing =
    canInvite &&
    organization.commissionPayoutMode === "stripe_connect" &&
    organization.permissions.includes("payments.read") &&
    !(await getCommissionMandate(orgId));
  const canMessage = organization.permissions.includes("messages.access");
  const canDelete =
    partner.dealCount === 0 &&
    contract?.status !== "signed" &&
    organization.permissions.includes("partners.archive");
  const rules =
    canInvite && contract?.status !== "awaiting_partner" ? await listCommissionRules(orgId) : [];
  const dateOf = (value: string | null) =>
    value ? format.dateTime(new Date(value), { dateStyle: "long" }) : null;
  const missing = <span className="text-fg-subtle font-normal">{t("detail.notProvided")}</span>;
  const contactPerson = [partner.firstName, partner.lastName].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={`/o/${orgId}/partners`}
        className="text-fg-muted hover:text-fg inline-flex w-fit items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>

      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={partner.displayName} size="lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h1 className="truncate text-2xl font-semibold tracking-tight">{partner.displayName}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <PartnerStatusBadge status={partner.status} />
            <Badge>
              {partner.kind === "company" ? (
                <Building2 className="size-3" aria-hidden="true" />
              ) : (
                <User className="size-3" aria-hidden="true" />
              )}
              {t(`kinds.${partner.kind}`)}
            </Badge>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canMessage && (
            <Button variant="secondary" asChild>
              <Link href={`/o/${orgId}/messages/${partner.id}`}>
                <MessagesSquare aria-hidden="true" />
                {t("detail.message")}
              </Link>
            </Button>
          )}
          {canDelete && (
            <DeletePartnerButton
              organizationId={orgId}
              partnerId={partner.id}
              name={partner.displayName}
            />
          )}
          {canInvite && !mandateMissing && (
            <InvitePartnerDialog
              organizationId={orgId}
              partnerId={partner.id}
              email={partner.email}
              rules={rules}
              contract={contract}
            />
          )}
        </div>
      </div>

      {mandateMissing && (
        <Alert tone="warning">
          {t.rich("invite.mandateRequired", {
            link: (chunks) => (
              <Link href={`/o/${orgId}/commissions`} className="font-medium underline">
                {chunks}
              </Link>
            ),
          })}
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("detail.identity")}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-3">
              {partner.kind === "company" && (
                <>
                  <Row label={t("detail.registrationNumber")}>
                    {partner.registrationNumber ?? missing}
                  </Row>
                  <Row label={t("detail.contactPerson")}>{contactPerson || missing}</Row>
                </>
              )}
              <Row label={t("detail.since")}>
                {partner.partnershipStartedOn
                  ? format.dateTime(new Date(partner.partnershipStartedOn), { dateStyle: "long" })
                  : missing}
              </Row>
              <Row label={t("detail.account")}>
                {partner.hasAccount ? t("account.linked") : t("account.none")}
              </Row>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("detail.contact")}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col gap-3">
              <Row label={t("detail.email")}>
                {partner.email ? (
                  <a href={`mailto:${partner.email}`} className="text-primary hover:underline">
                    {partner.email}
                  </a>
                ) : (
                  missing
                )}
              </Row>
              <Row label={t("detail.phone")}>
                {partner.phone ? (
                  <a href={`tel:${partner.phone.replace(/\s/g, "")}`} className="hover:underline">
                    {partner.phone}
                  </a>
                ) : (
                  missing
                )}
              </Row>
              <Row label={t("detail.city")}>{partner.city ?? missing}</Row>
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>{tContract("cardTitle")}</CardTitle>
          {contract && <ContractStatusBadge status={contract.status} />}
        </CardHeader>
        <CardContent>
          {!contract ? (
            <p className="text-fg-muted text-sm">{tContract("none")}</p>
          ) : (
            <div className="flex flex-col gap-4">
              <dl className="flex flex-col gap-3">
                <Row label={tContract("reference")}>{contract.reference}</Row>
                <Row label={tContract("rule")}>
                  {contract.content.commission.ruleName}
                  <span className="text-fg-muted block font-normal">
                    {contract.content.commission.summary}
                  </span>
                </Row>
                <Row label={tContract("companySignedAt")}>
                  {dateOf(contract.companySignedAt) ?? missing}
                </Row>
                <Row label={tContract("partnerSignedAt")}>
                  {dateOf(contract.partnerSignedAt) ?? missing}
                </Row>
              </dl>
              <Button asChild variant="secondary" className="w-fit">
                <Link href={`/o/${orgId}/partners/${partnerId}/contract`}>
                  <FileText aria-hidden="true" />
                  {tContract("view")}
                </Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
