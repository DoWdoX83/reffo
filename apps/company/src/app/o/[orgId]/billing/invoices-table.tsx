"use client";

import type { BillingInvoice, BillingInvoiceStatus } from "@reffo/types";
import { Badge, type BadgeTone, Button, Select } from "@reffo/ui";
import { formatMoney } from "@reffo/utils";
import { Download, ExternalLink } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

const ALL = "all";

const INVOICE_TONES: Record<BillingInvoiceStatus, BadgeTone> = {
  paid: "success",
  open: "warning",
  uncollectible: "danger",
  void: "neutral",
};

export function InvoicesTable({ invoices }: { invoices: BillingInvoice[] }) {
  const t = useTranslations("billing.invoices");
  const format = useFormatter();
  const [year, setYear] = useState(ALL);
  const [month, setMonth] = useState(ALL);

  const years = useMemo(
    () =>
      [...new Set(invoices.map((i) => new Date(i.createdAt).getFullYear()))].sort((a, b) => b - a),
    [invoices],
  );
  const monthOptions = useMemo(
    () =>
      Array.from({ length: 12 }, (_, m) => {
        const label = format.dateTime(new Date(2000, m, 1), { month: "long" });
        return { value: String(m), label: label.charAt(0).toUpperCase() + label.slice(1) };
      }),
    [format],
  );

  const filtered = invoices.filter((invoice) => {
    const created = new Date(invoice.createdAt);
    if (year !== ALL && created.getFullYear() !== Number(year)) return false;
    if (month !== ALL && created.getMonth() !== Number(month)) return false;
    return true;
  });
  const filtering = year !== ALL || month !== ALL;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          aria-label={t("filterMonth")}
          value={month}
          onValueChange={setMonth}
          options={[{ value: ALL, label: t("allMonths") }, ...monthOptions]}
          className="w-full whitespace-nowrap sm:w-44"
        />
        <Select
          aria-label={t("filterYear")}
          value={year}
          onValueChange={setYear}
          options={[
            { value: ALL, label: t("allYears") },
            ...years.map((y) => ({ value: String(y), label: String(y) })),
          ]}
          className="w-full whitespace-nowrap sm:w-48"
        />
        {filtering && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setYear(ALL);
              setMonth(ALL);
            }}
          >
            {t("resetFilters")}
          </Button>
        )}
        <span className="text-fg-muted ml-auto text-xs">
          {t("count", { count: filtered.length })}
        </span>
      </div>

      {filtered.length === 0 ? (
        <p className="text-fg-muted py-6 text-center text-sm">{t("noResults")}</p>
      ) : (
        <>
          <ul className="border-border divide-border -mx-5 max-h-96 divide-y overflow-auto border-t md:hidden">
            {filtered.map((invoice) => {
              const href = invoice.pdfUrl ?? invoice.hostedUrl;
              return (
                <li key={invoice.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-sm font-medium">
                      {format.dateTime(new Date(invoice.createdAt), { dateStyle: "long" })}
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="tabular text-sm font-semibold">
                        {formatMoney(invoice.totalMinor, invoice.currency)}
                      </span>
                      <Badge tone={INVOICE_TONES[invoice.status]}>
                        {t(`statuses.${invoice.status}`)}
                      </Badge>
                    </span>
                    {invoice.number && (
                      <span className="text-fg-muted truncate text-xs">{invoice.number}</span>
                    )}
                  </div>
                  {href && (
                    <Button asChild variant="ghost" size="sm">
                      <a href={href} target="_blank" rel="noreferrer">
                        {invoice.pdfUrl ? (
                          <Download aria-hidden="true" />
                        ) : (
                          <ExternalLink aria-hidden="true" />
                        )}
                        {invoice.pdfUrl ? t("download") : t("view")}
                      </a>
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="border-border -mx-5 hidden max-h-80 overflow-auto border-t md:block">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-surface sticky top-0 z-10">
                <tr className="text-fg-muted text-left text-xs shadow-[inset_0_-1px_0_var(--color-border)]">
                  <th className="py-2 pr-3 pl-5 font-medium">{t("date")}</th>
                  <th className="px-3 py-2 font-medium">{t("number")}</th>
                  <th className="px-3 py-2 font-medium">{t("period")}</th>
                  <th className="px-3 py-2 text-right font-medium">{t("amount")}</th>
                  <th className="px-3 py-2 font-medium">{t("status")}</th>
                  <th className="py-2 pr-5 pl-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((invoice) => (
                  <tr key={invoice.id} className="border-border border-b last:border-b-0">
                    <td className="py-3 pr-3 pl-5 whitespace-nowrap">
                      {format.dateTime(new Date(invoice.createdAt), { dateStyle: "long" })}
                    </td>
                    <td className="text-fg-muted px-3 py-3">{invoice.number ?? "—"}</td>
                    <td className="text-fg-muted px-3 py-3 whitespace-nowrap">
                      {invoice.periodStart && invoice.periodEnd
                        ? format.dateTimeRange(
                            new Date(invoice.periodStart),
                            new Date(invoice.periodEnd),
                            { dateStyle: "short" },
                          )
                        : "—"}
                    </td>
                    <td className="tabular px-3 py-3 text-right font-semibold whitespace-nowrap">
                      {formatMoney(invoice.totalMinor, invoice.currency)}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={INVOICE_TONES[invoice.status]}>
                        {t(`statuses.${invoice.status}`)}
                      </Badge>
                    </td>
                    <td className="py-3 pr-5 pl-3 text-right whitespace-nowrap">
                      {invoice.pdfUrl ? (
                        <Button asChild variant="ghost" size="sm">
                          <a href={invoice.pdfUrl} target="_blank" rel="noreferrer">
                            <Download aria-hidden="true" />
                            {t("download")}
                          </a>
                        </Button>
                      ) : invoice.hostedUrl ? (
                        <Button asChild variant="ghost" size="sm">
                          <a href={invoice.hostedUrl} target="_blank" rel="noreferrer">
                            <ExternalLink aria-hidden="true" />
                            {t("view")}
                          </a>
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
