import { Card, ContractDocument, PrintButton } from "@reffo/ui";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContractStatusBadge } from "@/components/contract-status-badge";
import { getPartner, getPartnerContract } from "@/lib/api";

export const metadata: Metadata = { title: "Contrat d'apporteur d'affaires" };

export default async function PartnerContractPage({
  params,
}: PageProps<"/o/[orgId]/partners/[partnerId]/contract">) {
  const { orgId, partnerId } = await params;
  const [partner, contract, t] = await Promise.all([
    getPartner(orgId, partnerId),
    getPartnerContract(orgId, partnerId),
    getTranslations("contracts"),
  ]);
  if (!contract) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/o/${orgId}/partners/${partnerId}`}
          className="text-fg-muted hover:text-fg inline-flex w-fit items-center gap-1.5 text-sm font-medium"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {partner.displayName}
        </Link>
        <div className="flex items-center gap-3">
          <ContractStatusBadge status={contract.status} />
          <PrintButton>{t("print")}</PrintButton>
        </div>
      </div>
      <Card className="mx-auto w-full max-w-3xl p-6 sm:p-10 print:border-0 print:p-0 print:shadow-none">
        <ContractDocument contract={contract} />
      </Card>
    </div>
  );
}
