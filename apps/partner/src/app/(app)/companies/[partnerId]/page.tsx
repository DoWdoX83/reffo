import { Avatar, Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@reffo/ui";
import { ArrowLeft, FileText, MessagesSquare, Send } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMe, getRelationshipContract, listDeals } from "@/lib/api";

export async function generateMetadata({
  params,
}: PageProps<"/companies/[partnerId]">): Promise<Metadata> {
  const { partnerId } = await params;
  const me = await getMe();
  const relationship = me.partnerRelationships.find((r) => r.partnerId === partnerId);
  return { title: relationship?.organizationName ?? "Entreprise" };
}

export default async function CompanyPage({ params }: PageProps<"/companies/[partnerId]">) {
  const { partnerId } = await params;
  const me = await getMe();
  const relationship = me.partnerRelationships.find((r) => r.partnerId === partnerId);
  if (!relationship) notFound();

  const [contract, deals, t, format] = await Promise.all([
    getRelationshipContract(partnerId),
    listDeals(),
    getTranslations("partnerCompany"),
    getFormatter(),
  ]);
  const dealCount = deals.filter((d) => d.partnerId === partnerId).length;

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/companies"
        className="text-fg-muted hover:text-fg inline-flex w-fit items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t("back")}
      </Link>

      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={relationship.organizationName} size="lg" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="truncate text-2xl font-semibold tracking-tight">
            {relationship.organizationName}
          </h1>
          <p className="text-fg-muted text-sm">{t("deals", { count: dealCount })}</p>
        </div>
        <Button variant="secondary" asChild>
          <Link href={`/messages/${partnerId}`}>
            <MessagesSquare aria-hidden="true" />
            {t("message")}
          </Link>
        </Button>
        <Button asChild>
          <Link href={`/deals/new?company=${partnerId}`}>
            <Send aria-hidden="true" />
            {t("submit")}
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle>{t("contractTitle")}</CardTitle>
            {contract && (
              <p className="text-fg-muted text-sm">
                {contract.content.commission.ruleName} — {contract.content.commission.summary}
              </p>
            )}
          </div>
          {contract && (
            <div className="flex items-center gap-3">
              {contract.status === "signed" && contract.partnerSignedAt && (
                <Badge tone="success">
                  {t("signedOn", {
                    date: format.dateTime(new Date(contract.partnerSignedAt), {
                      dateStyle: "long",
                    }),
                  })}
                </Badge>
              )}
              <Button asChild variant="secondary">
                <Link href={`/companies/${partnerId}/contract`}>
                  <FileText aria-hidden="true" />
                  {t("viewContract")}
                </Link>
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {!contract && <p className="text-fg-muted text-sm">{t("noContract")}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
