import { Card, CardTitle, PrintButton, StatementDocument } from "@reffo/ui";
import { formatMoney } from "@reffo/utils";
import { ArrowLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCommissionStatement, listCommissionStatements } from "@/lib/api";
import { monthLabel, statementMonths } from "../months";

export const metadata: Metadata = { title: "Paiements du mois" };

export default async function PaymentMonthPage({ params }: PageProps<"/payments/[month]">) {
  const { month: key } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)) notFound();
  const [summaries, t, format] = await Promise.all([
    listCommissionStatements(),
    getTranslations("partnerPayments"),
    getFormatter(),
  ]);
  const month = statementMonths(summaries).find((m) => m.key === key);
  if (!month) notFound();
  const statements = await Promise.all(month.statements.map((s) => getCommissionStatement(s.id)));
  const label = monthLabel(format, month.periodMonth);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/payments"
          className="text-fg-muted hover:text-fg inline-flex w-fit items-center gap-1.5 text-sm font-medium"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("title")}
        </Link>
        <PrintButton>{t("month.print")}</PrintButton>
      </div>

      <div className="flex flex-col gap-1 print:hidden">
        <h1 className="text-2xl font-semibold tracking-tight">{label}</h1>
        <p className="text-fg-muted">
          {t("month.subtitle", {
            count: month.dealCount,
            amount: month.totals.map((x) => formatMoney(x.amountMinor, x.currency)).join(" + "),
          })}
        </p>
      </div>

      <Card className="flex flex-col gap-3 p-5 print:hidden">
        <CardTitle>{t("month.deals")}</CardTitle>
        <ul className="divide-border flex flex-col divide-y">
          {statements.flatMap((statement) =>
            statement.lines.map((line) => (
              <li key={line.dealId}>
                <Link
                  href={`/deals/${line.dealId}`}
                  className="hover:bg-surface-muted -mx-2 flex flex-wrap items-center gap-3 rounded-md px-2 py-3"
                >
                  <div className="flex min-w-40 flex-1 flex-col">
                    <p className="truncate text-sm font-medium">{line.title}</p>
                    <p className="text-fg-muted text-xs">
                      {line.reference} · {statement.organizationName ?? statement.company.name}
                    </p>
                  </div>
                  <p className="text-sm font-semibold">
                    {formatMoney(line.amountMinor, statement.currency)}
                  </p>
                  <ChevronRight className="text-fg-muted size-4" aria-hidden="true" />
                </Link>
              </li>
            )),
          )}
        </ul>
      </Card>

      <div className="flex flex-col gap-6">
        <h2 className="font-semibold print:hidden">
          {t("month.statements", { count: statements.length })}
        </h2>
        {statements.map((statement) => (
          <Card
            key={statement.id}
            className="mx-auto w-full max-w-3xl p-6 sm:p-10 print:break-after-page print:border-0 print:p-0 print:shadow-none"
          >
            <StatementDocument statement={statement} />
          </Card>
        ))}
      </div>
    </div>
  );
}
