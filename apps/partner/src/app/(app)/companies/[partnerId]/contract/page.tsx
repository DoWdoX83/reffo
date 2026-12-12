import { Card, ContractDocument, PrintButton } from "@reffo/ui";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe, getRelationshipContract } from "@/lib/api";

export const metadata: Metadata = { title: "Contrat d'apporteur d'affaires" };

export default async function CompanyContractPage({
  params,
}: PageProps<"/companies/[partnerId]/contract">) {
  const { partnerId } = await params;
  const me = await getMe();
  const relationship = me.partnerRelationships.find((r) => r.partnerId === partnerId);
  if (!relationship) notFound();
  const [contract, t] = await Promise.all([
    getRelationshipContract(partnerId),
    getTranslations("partnerCompany"),
  ]);
  if (!contract) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/companies/${partnerId}`}
          className="text-fg-muted hover:text-fg inline-flex w-fit items-center gap-1.5 text-sm font-medium"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {relationship.organizationName}
        </Link>
        <PrintButton>{t("print")}</PrintButton>
      </div>
      <Card className="mx-auto w-full max-w-3xl p-6 sm:p-10 print:border-0 print:p-0 print:shadow-none">
        <ContractDocument contract={contract} />
      </Card>
    </div>
  );
}
