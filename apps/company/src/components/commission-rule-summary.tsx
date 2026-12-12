import type { CommissionRule, CommissionTier, CommissionTiers, CurrencyCode } from "@reffo/types";
import { formatMoneyShort } from "@reffo/utils";
import { useFormatter, useTranslations } from "next-intl";

type Terms = Pick<
  CommissionRule,
  | "basis"
  | "ratePercent"
  | "fixedAmountMinor"
  | "minAmountMinor"
  | "maxAmountMinor"
  | "currency"
  | "tiered"
>;

type TierTerms = Pick<
  CommissionTier,
  "kind" | "ratePercent" | "fixedAmountMinor" | "minAmountMinor" | "maxAmountMinor"
>;

/** Labels of tier ranges ("De la 1re à la 5e affaire") and amounts ("10 % du montant HT"). */
export function useTierText(currency: CurrencyCode) {
  const t = useTranslations("commissions");
  const format = useFormatter();
  const money = (minor: number) => formatMoneyShort(minor, currency);
  const rate = (value: number) => `${format.number(value, { maximumFractionDigits: 4 })} %`;

  const amount = (tier: TierTerms) => {
    if (tier.kind === "fixed")
      return t("tiers.fixed", { amount: money(tier.fixedAmountMinor ?? 0) });
    const parts = [t("tiers.percentage", { rate: rate(tier.ratePercent ?? 0) })];
    if (tier.minAmountMinor != null)
      parts.push(t("summary.min", { amount: money(tier.minAmountMinor) }));
    if (tier.maxAmountMinor != null)
      parts.push(t("summary.max", { amount: money(tier.maxAmountMinor) }));
    return parts.join(" · ");
  };

  const range = (tiered: Pick<CommissionTiers, "metric" | "tiers">, index: number) => {
    const from = tiered.tiers[index]?.from ?? 0;
    const next = tiered.tiers[index + 1]?.from;
    if (tiered.metric === "deal_count") {
      if (next === undefined) return t("tiers.countFrom", { from });
      return next - 1 === from
        ? t("tiers.countSingle", { from })
        : t("tiers.countBetween", { from, to: next - 1 });
    }
    if (next === undefined) return t("tiers.revenueFrom", { from: money(from) });
    return index === 0
      ? t("tiers.revenueBelow", { to: money(next) })
      : t("tiers.revenueBetween", { from: money(from), to: money(next) });
  };

  return { amount, range };
}

/** One-line, human description of a commission rule ("10 % du montant HT · Plafond 2 000 €"). */
export function CommissionRuleSummary({ rule }: { rule: Terms }) {
  const t = useTranslations("commissions.summary");
  const { amount } = useTierText(rule.currency);

  if (rule.basis === "tiered") {
    return rule.tiered ? (
      <>{t("tiered", { count: rule.tiered.tiers.length, metric: rule.tiered.metric })}</>
    ) : null;
  }
  return (
    <>
      {amount({
        kind: rule.basis === "fixed" ? "fixed" : "percentage",
        ratePercent: rule.ratePercent,
        fixedAmountMinor: rule.fixedAmountMinor,
        minAmountMinor: rule.minAmountMinor,
        maxAmountMinor: rule.maxAmountMinor,
      })}
    </>
  );
}

/** Tiers of a rule, one line each, with the counter period and the tier mode. */
export function CommissionTierList({
  tiered,
  currency,
}: {
  tiered: CommissionTiers;
  currency: CurrencyCode;
}) {
  const t = useTranslations("commissions.summary");
  const { amount, range } = useTierText(currency);
  return (
    <div className="flex flex-col gap-2">
      <ol className="flex flex-col gap-1.5">
        {tiered.tiers.map((tier, index) => (
          <li
            key={tier.from}
            className="bg-surface-muted rounded-control flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3 py-2 text-sm"
          >
            <span className="text-fg-muted">{range(tiered, index)}</span>
            <span className="font-medium">{amount(tier)}</span>
          </li>
        ))}
      </ol>
      <p className="text-fg-muted text-xs">
        {t("mode", { mode: tiered.mode })} · {t("period", { period: tiered.period })}
      </p>
    </div>
  );
}
