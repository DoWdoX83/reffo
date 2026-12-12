import type { CommissionStatus, CommissionTier, CurrencyCode, DealCommission } from "@reffo/types";
import { Badge, type BadgeTone } from "@reffo/ui";
import { formatMoney, formatMoneyShort } from "@reffo/utils";
import { useFormatter, useTranslations } from "next-intl";

const STATUS_TONES: Partial<Record<CommissionStatus, BadgeTone>> = {
  payable: "warning",
  partially_paid: "info",
  paid: "success",
  cancelled: "danger",
};

function useTierAmount(currency: CurrencyCode) {
  const t = useTranslations("commissions");
  const format = useFormatter();
  const money = (minor: number) => formatMoneyShort(minor, currency);
  return (tier: CommissionTier) => {
    if (tier.kind === "fixed")
      return t("tiers.fixed", { amount: money(tier.fixedAmountMinor ?? 0) });
    const rate = `${format.number(tier.ratePercent ?? 0, { maximumFractionDigits: 4 })} %`;
    const parts = [t("tiers.percentage", { rate })];
    if (tier.minAmountMinor != null)
      parts.push(t("summary.min", { amount: money(tier.minAmountMinor) }));
    if (tier.maxAmountMinor != null)
      parts.push(t("summary.max", { amount: money(tier.maxAmountMinor) }));
    return parts.join(" · ");
  };
}

export function CommissionStatusBadge({ status }: { status: CommissionStatus }) {
  const t = useTranslations("dealCommission.status");
  return <Badge tone={STATUS_TONES[status] ?? "neutral"}>{t(status)}</Badge>;
}

/** Amount of a deal's commission and how it was computed. */
export function CommissionBreakdown({ commission }: { commission: DealCommission }) {
  const t = useTranslations("dealCommission");
  const amount = useTierAmount(commission.currency);
  const money = (minor: number) => formatMoney(minor, commission.currency);
  const calc = commission.calculation;

  const rows: { label: string; value: string }[] = [];
  if (commission.baseAmountMinor != null) {
    rows.push({ label: t("base"), value: money(commission.baseAmountMinor) });
  }
  if (calc && calc.tierCount > 1) {
    rows.push({
      label: t("tier", { index: calc.tierIndex, count: calc.tierCount }),
      value:
        calc.metric === "revenue" && calc.cumulativeRevenueMinor != null
          ? t("cumulative", { amount: money(calc.cumulativeRevenueMinor) })
          : t("rank", { rank: calc.dealRank, period: calc.period }),
    });
  }
  if (calc) {
    rows.push({
      label: calc.catchUpMinor > 0 ? t("tierAmount") : t("total"),
      value: `${amount(calc.tier)} = ${money(calc.tierAmountMinor)}`,
    });
    if (calc.catchUpMinor > 0) {
      rows.push({ label: t("catchUp"), value: `+ ${money(calc.catchUpMinor)}` });
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-2xl font-semibold tracking-tight">{money(commission.amountMinor)}</p>
        <CommissionStatusBadge status={commission.status} />
      </div>
      {rows.length > 0 && (
        <dl className="border-border flex flex-col gap-2 border-t pt-3 text-sm">
          {rows.map((row) => (
            <div key={row.label} className="flex flex-wrap justify-between gap-x-3">
              <dt className="text-fg-muted">{row.label}</dt>
              <dd className="font-medium">{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {commission.paidAmountMinor > 0 && commission.status !== "paid" && (
        <p className="text-fg-muted text-xs">
          {t("paid", { amount: money(commission.paidAmountMinor) })}
        </p>
      )}
    </div>
  );
}
