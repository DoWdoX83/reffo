import { Card, CardContent, CardHeader, CardTitle, ContractDocument, EmptyState } from "@reffo/ui";
import { ArrowLeft, Hourglass, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getInvitationContract, listPendingInvitations } from "@/lib/api";
import { JoinSignature } from "./join-signature";

export const metadata: Metadata = { title: "Contrat d'apporteur d'affaires" };

export default async function JoinPage({ params }: PageProps<"/join/[invitationId]">) {
  const { invitationId } = await params;
  const [invitations, t] = await Promise.all([
    listPendingInvitations(),
    getTranslations("partnerJoin"),
  ]);
  const invitation = invitations.find((i) => i.id === invitationId);
  if (!invitation) redirect("/companies");
  const contract = await getInvitationContract(invitationId);

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/companies?tab=invitations"
        className="text-fg-muted hover:text-fg inline-flex w-fit items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {t("title", { organization: invitation.organizationName })}
        </h1>
        <p className="text-fg-muted">{t("subtitle")}</p>
      </div>

      {!contract ? (
        <Card className="p-5">
          <EmptyState
            icon={Hourglass}
            title={t("notReadyTitle")}
            description={t("notReadyDescription", { organization: invitation.organizationName })}
            className="py-10"
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Card className="p-6 sm:p-10">
            <ContractDocument contract={contract} />
          </Card>
          <Card className="lg:sticky lg:top-20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="text-primary size-5" aria-hidden="true" />
                {t("signTitle")}
              </CardTitle>
              <p className="text-fg-muted text-sm">{t("signDescription")}</p>
            </CardHeader>
            <CardContent>
              <JoinSignature
                invitationId={invitationId}
                partnerId={invitation.partnerId}
                alreadySigned={contract.status === "signed"}
              />
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
