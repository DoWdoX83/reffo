import type { CommissionStatementSummary, CurrencyCode } from "@reffo/types";
import type { getFormatter } from "next-intl/server";

export type StatementMonth = {
  /** "YYYY-MM", used in the URL. */
  key: string;
  periodMonth: string;
  dealCount: number;
  companies: string[];
  totals: { currency: CurrencyCode; amountMinor: number }[];
  statements: CommissionStatementSummary[];
};

/** Groups statements by month of signature, most recent first. */
export function statementMonths(statements: CommissionStatementSummary[]): StatementMonth[] {
  const months = new Map<string, StatementMonth>();
  for (const statement of statements) {
    const key = statement.periodMonth.slice(0, 7);
    const month = months.get(key) ?? {
      key,
      periodMonth: statement.periodMonth,
      dealCount: 0,
      companies: [],
      totals: [],
      statements: [],
    };
    month.dealCount += statement.dealCount;
    const company = statement.organizationName ?? "";
    if (company && !month.companies.includes(company)) month.companies.push(company);
    const total = month.totals.find((t) => t.currency === statement.currency);
    if (total) total.amountMinor += statement.totalMinor;
    else month.totals.push({ currency: statement.currency, amountMinor: statement.totalMinor });
    month.statements.push(statement);
    months.set(key, month);
  }
  return [...months.values()].sort((a, b) => b.key.localeCompare(a.key));
}

export function monthLabel(format: Awaited<ReturnType<typeof getFormatter>>, periodMonth: string) {
  const label = format.dateTime(new Date(`${periodMonth.slice(0, 10)}T00:00:00Z`), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}
