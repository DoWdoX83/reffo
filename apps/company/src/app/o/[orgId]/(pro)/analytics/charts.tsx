import type { CurrencyCode, OrganizationAnalytics } from "@reffo/types";
import { Avatar, Card, CardTitle, EmptyState } from "@reffo/ui";
import { formatMoneyShort } from "@reffo/utils";
import { Users } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";

const RECEIVED_COLOR = "color-mix(in srgb, var(--color-brand) 30%, white)";
const SIGNED_COLOR = "var(--color-brand)";

function percent(value: number, total: number) {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="text-fg-muted flex flex-wrap items-center gap-4 text-xs">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full" style={{ background: item.color }} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/** Vertical bars per month; `bars` returns one or more [value, color] for a month. */
async function MonthlyBars({
  monthly,
  bars,
  title,
}: {
  monthly: OrganizationAnalytics["monthly"];
  bars: (month: OrganizationAnalytics["monthly"][number]) => { value: number; color: string }[];
  title: (month: OrganizationAnalytics["monthly"][number]) => string;
}) {
  const format = await getFormatter();
  const max = Math.max(1, ...monthly.flatMap((m) => bars(m).map((b) => b.value)));
  return (
    <div className="flex h-52 items-end gap-1.5 sm:gap-2">
      {monthly.map((month) => (
        <div
          key={month.month}
          title={title(month)}
          className="group flex h-full min-w-0 flex-1 flex-col items-center gap-2"
        >
          <div className="flex w-full flex-1 items-end justify-center gap-0.5">
            {bars(month).map((bar, index) => (
              <span
                key={index}
                className="w-full max-w-4 rounded-t-[4px] transition-opacity group-hover:opacity-80"
                style={{
                  height: `${bar.value > 0 ? Math.max(3, (bar.value / max) * 100) : 0}%`,
                  background: bar.color,
                }}
              />
            ))}
          </div>
          <span className="text-fg-subtle text-[11px] capitalize">
            <span className="sm:hidden" aria-hidden="true">
              {format.dateTime(new Date(`${month.month}-01T00:00:00Z`), {
                month: "narrow",
                timeZone: "UTC",
              })}
            </span>
            <span className="max-sm:sr-only">
              {format.dateTime(new Date(`${month.month}-01T00:00:00Z`), {
                month: "short",
                timeZone: "UTC",
              })}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

export async function DealsByMonth({ monthly }: { monthly: OrganizationAnalytics["monthly"] }) {
  const t = await getTranslations("analytics.monthly");
  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle>{t("dealsTitle")}</CardTitle>
        <Legend
          items={[
            { label: t("received"), color: RECEIVED_COLOR },
            { label: t("signed"), color: SIGNED_COLOR },
          ]}
        />
      </div>
      <MonthlyBars
        monthly={monthly}
        bars={(m) => [
          { value: m.received, color: RECEIVED_COLOR },
          { value: m.signed, color: SIGNED_COLOR },
        ]}
        title={(m) => t("dealsTooltip", { received: m.received, signed: m.signed })}
      />
    </Card>
  );
}

export async function RevenueByMonth({
  monthly,
  currency,
}: {
  monthly: OrganizationAnalytics["monthly"];
  currency: CurrencyCode;
}) {
  const t = await getTranslations("analytics.monthly");
  const total = monthly.reduce((sum, m) => sum + m.revenueMinor, 0);
  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <CardTitle>{t("revenueTitle")}</CardTitle>
        <span className="text-fg-muted text-sm">
          {t("revenueTotal", { amount: formatMoneyShort(total, currency) })}
        </span>
      </div>
      <MonthlyBars
        monthly={monthly}
        bars={(m) => [{ value: m.revenueMinor, color: SIGNED_COLOR }]}
        title={(m) => formatMoneyShort(m.revenueMinor, currency)}
      />
    </Card>
  );
}

export async function Funnel({
  funnel,
  openCount,
  openValueMinor,
  currency,
}: {
  funnel: OrganizationAnalytics["funnel"];
  openCount: number;
  openValueMinor: number;
  currency: CurrencyCode;
}) {
  const t = await getTranslations("analytics.funnel");
  const steps = [
    { key: "received", value: funnel.received },
    { key: "inProgress", value: funnel.inProgress },
    { key: "signed", value: funnel.signed },
    { key: "clientPaid", value: funnel.clientPaid },
  ] as const;
  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="flex flex-col gap-0.5">
        <CardTitle>{t("title")}</CardTitle>
        <p className="text-fg-muted text-sm">{t("description")}</p>
      </div>
      <ol className="flex flex-col gap-3.5">
        {steps.map((step, index) => {
          const share = percent(step.value, funnel.received);
          const previous = index > 0 ? steps[index - 1]!.value : null;
          return (
            <li key={step.key} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">{t(step.key)}</span>
                <span className="text-fg-muted tabular">
                  <span className="text-fg font-semibold">{step.value}</span>
                  {index > 0 && ` · ${share} %`}
                </span>
              </div>
              <div className="bg-surface-muted h-2.5 overflow-hidden rounded-full">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${funnel.received > 0 ? Math.max(step.value > 0 ? 2 : 0, share) : 0}%`,
                    background: `color-mix(in srgb, var(--color-brand) ${100 - index * 18}%, white)`,
                  }}
                />
              </div>
              {previous !== null && previous > 0 && (
                <span className="text-fg-subtle text-xs">
                  {t("stepRate", { rate: percent(step.value, previous) })}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <div className="border-border text-fg-muted flex items-center justify-between gap-3 border-t pt-4 text-sm">
        <span>{t("open", { count: openCount })}</span>
        <span className="text-fg tabular font-semibold">
          {formatMoneyShort(openValueMinor, currency)}
        </span>
      </div>
    </Card>
  );
}

export async function TopPartners({
  partners,
  activePartners,
  currency,
  partnersHref,
}: {
  partners: OrganizationAnalytics["partners"];
  activePartners: number;
  currency: CurrencyCode;
  partnersHref: string;
}) {
  const t = await getTranslations("analytics.partners");
  const showCommission = partners.some((p) => p.commissionMinor !== null);
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <CardTitle>{t("title")}</CardTitle>
        <span className="text-fg-muted text-sm">{t("active", { count: activePartners })}</span>
      </div>
      {partners.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          className="py-8"
        />
      ) : (
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full text-sm sm:min-w-[560px]">
            <thead>
              <tr className="text-fg-muted border-border border-b text-left text-xs">
                <th className="py-2 pr-3 pl-5 font-medium">{t("partner")}</th>
                <th className="px-3 py-2 text-right font-medium max-sm:hidden max-sm:px-2">
                  {t("received")}
                </th>
                <th className="px-3 py-2 text-right font-medium max-sm:px-2">{t("signed")}</th>
                <th className="px-3 py-2 text-right font-medium max-sm:hidden max-sm:px-2">
                  {t("conversion")}
                </th>
                <th className="px-3 py-2 text-right font-medium max-sm:px-2 max-sm:pr-5">
                  {t("revenue")}
                </th>
                {showCommission && (
                  <th className="py-2 pr-5 pl-3 text-right font-medium max-sm:hidden">
                    {t("commission")}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {partners.map((partner) => (
                <tr
                  key={partner.id}
                  className="border-border hover:bg-surface-muted/60 relative border-b transition-colors last:border-b-0"
                >
                  <td className="py-3 pr-3 pl-5">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={partner.name} size="sm" className="max-sm:hidden" />
                      <Link
                        href={`${partnersHref}/${partner.id}`}
                        className="block max-w-28 truncate font-medium after:absolute after:inset-0 sm:max-w-none"
                      >
                        {partner.name}
                      </Link>
                    </div>
                  </td>
                  <td className="tabular px-3 py-3 text-right max-sm:hidden max-sm:px-2">
                    {partner.received}
                  </td>
                  <td className="tabular px-3 py-3 text-right max-sm:px-2">{partner.signed}</td>
                  <td className="tabular text-fg-muted px-3 py-3 text-right max-sm:hidden max-sm:px-2">
                    {partner.received > 0 ? `${percent(partner.signed, partner.received)} %` : "—"}
                  </td>
                  <td className="tabular px-3 py-3 text-right font-semibold max-sm:px-2 max-sm:pr-5">
                    {formatMoneyShort(partner.revenueMinor, currency)}
                  </td>
                  {showCommission && (
                    <td className="tabular text-fg-muted py-3 pr-5 pl-3 text-right max-sm:hidden">
                      {partner.commissionMinor === null
                        ? "—"
                        : formatMoneyShort(partner.commissionMinor, currency)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
