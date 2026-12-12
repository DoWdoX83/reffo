import { Alert, Avatar, Card, EmptyState } from "@reffo/ui";
import { Hourglass, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CompanyPicker } from "@/components/new-deal-button";
import { getMe, getPayoutAccount, listDealTypes, syncPayoutAccount } from "@/lib/api";
import { StripeButton } from "../../payments/stripe-button";
import { SubmitDealForm } from "./submit-deal-form";

export const metadata: Metadata = { title: "Transmettre une affaire" };

export default async function NewDealPage({ searchParams }: PageProps<"/deals/new">) {
  const [{ company, onboarding }, me, t] = await Promise.all([
    searchParams,
    getMe(),
    getTranslations("partnerDeals"),
  ]);
  const relationships = me.partnerRelationships;
  if (relationships.length === 0) redirect("/");

  const relationship =
    relationships.find((r) => r.partnerId === company) ??
    (relationships.length === 1 ? relationships[0] : undefined);

  const header = (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold tracking-tight">{t("new.title")}</h1>
      <p className="text-fg-muted">{t("new.subtitle")}</p>
    </div>
  );

  if (!relationship) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        {header}
        <Card className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-semibold">{t("pickCompany.title")}</h2>
            <p className="text-fg-muted text-sm">{t("pickCompany.description")}</p>
          </div>
          <CompanyPicker
            companies={relationships.map((r) => ({
              partnerId: r.partnerId,
              name: r.organizationName,
            }))}
          />
        </Card>
      </div>
    );
  }

  const payoutAccount =
    relationship.commissionPayoutMode === "stripe_connect"
      ? await (onboarding === "return" ? syncPayoutAccount() : getPayoutAccount()).catch(() => null)
      : undefined;
  const payoutAccountMissing = payoutAccount !== undefined && payoutAccount?.status !== "active";

  const companyBadge = (
    <div className="flex items-center gap-2 text-sm">
      <Avatar name={relationship.organizationName} size="sm" />
      <span className="font-medium">{relationship.organizationName}</span>
      {relationships.length > 1 && (
        <Link href="/deals/new" className="text-primary ml-1 text-xs font-medium hover:underline">
          {t("new.changeCompany")}
        </Link>
      )}
    </div>
  );

  if (payoutAccountMissing) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        {header}
        {companyBadge}
        {onboarding === "refresh" && (
          <Alert tone="warning">{t("new.payoutRequired.expired")}</Alert>
        )}
        <Card>
          {payoutAccount?.status === "pending_verification" ? (
            <EmptyState
              icon={Hourglass}
              title={t("new.payoutRequired.pendingTitle")}
              description={t("new.payoutRequired.pendingDescription")}
            />
          ) : (
            <EmptyState
              icon={Wallet}
              title={t("new.payoutRequired.title")}
              description={t("new.payoutRequired.description", {
                company: relationship.organizationName,
              })}
              action={
                <StripeButton
                  kind="onboarding"
                  returnToPartnerId={relationship.partnerId}
                  label={t(
                    payoutAccount?.status === "incomplete"
                      ? "new.payoutRequired.resume"
                      : "new.payoutRequired.action",
                  )}
                />
              }
            />
          )}
        </Card>
      </div>
    );
  }

  const dealTypes = await listDealTypes(relationship.partnerId);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      {header}
      {companyBadge}
      <Card className="p-5 sm:p-6">
        <SubmitDealForm partnerId={relationship.partnerId} dealTypes={dealTypes} />
      </Card>
    </div>
  );
}
