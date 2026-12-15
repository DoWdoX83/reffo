import { Card, PrintButton, StatementDocument } from "@reffo/ui";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { getCommissionStatement } from "@/lib/api";

export async function generateMetadata({
  params,
}: PageProps<"/o/[orgId]/payments/[statementId]">): Promise<Metadata> {
  const { orgId, statementId } = await params;
  const statement = await getCommissionStatement(orgId, statementId);
  return { title: statement.number };
}

export default async function StatementPage({
  params,
}: PageProps<"/o/[orgId]/payments/[statementId]">) {
  const { orgId, statementId } = await params;
  const [statement, t] = await Promise.all([
    getCommissionStatement(orgId, statementId),
    getTranslations("commissionPayments"),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/o/${orgId}/payments`}
          className="text-fg-muted hover:text-fg inline-flex w-fit items-center gap-1.5 text-sm font-medium"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("back")}
        </Link>
        <PrintButton>{t("print")}</PrintButton>
      </div>
      <Card className="mx-auto w-full max-w-3xl p-6 sm:p-10 print:border-0 print:p-0 print:shadow-none">
        <StatementDocument statement={statement} />
      </Card>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 print:hidden">
        <h2 className="text-sm font-semibold">{t("deals")}</h2>
        <ul className="flex flex-wrap gap-2">
          {statement.lines.map((line) => (
            <li key={line.dealId}>
              <Link
                href={`/o/${orgId}/deals/${line.dealId}`}
                className="border-border hover:bg-surface-muted rounded-control inline-flex border px-3 py-1.5 text-sm"
              >
                {line.reference} · {line.title}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
