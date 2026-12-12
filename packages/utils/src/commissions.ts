export type SimulatedTier = {
  from: number;
  kind: "percentage" | "fixed";
  ratePercent: number | null;
  fixedAmountMinor: number | null;
  minAmountMinor: number | null;
  maxAmountMinor: number | null;
};

export type SimulatedScale = {
  metric: "deal_count" | "revenue";
  mode: "progressive" | "retroactive";
  tiers: SimulatedTier[];
};

export type SimulatedCommission = {
  rank: number;
  baseMinor: number;
  tierIndex: number;
  tierAmountMinor: number;
  catchUpMinor: number;
  amountMinor: number;
};

/** Amount of one tier for a deal amount, rounded half away from zero (as the database does). */
export function tierAmountMinor(tier: SimulatedTier, baseMinor: number): number {
  if (tier.kind === "fixed") return tier.fixedAmountMinor ?? 0;
  const raw = (baseMinor * (tier.ratePercent ?? 0)) / 100;
  let amount = Math.sign(raw) * Math.round(Math.abs(raw));
  if (tier.minAmountMinor != null) amount = Math.max(amount, tier.minAmountMinor);
  if (tier.maxAmountMinor != null) amount = Math.min(amount, tier.maxAmountMinor);
  return amount;
}

/**
 * Commissions of successive deals signed within one period, mirroring the database engine:
 * the tier is chosen from the deal rank or the cumulative revenue (this deal included);
 * in retroactive mode the earlier deals are topped up to the reached tier, never reduced.
 */
export function simulateCommissions(
  scale: SimulatedScale,
  dealAmountsMinor: number[],
): SimulatedCommission[] {
  const results: SimulatedCommission[] = [];
  let revenue = 0;
  let computed = 0;
  dealAmountsMinor.forEach((baseMinor, index) => {
    revenue += baseMinor;
    const value = scale.metric === "deal_count" ? index + 1 : revenue;
    let tierIndex = 0;
    scale.tiers.forEach((tier, i) => {
      if (tier.from <= value) tierIndex = i;
    });
    const tier = scale.tiers[tierIndex];
    if (!tier) return;
    const tierAmount = tierAmountMinor(tier, baseMinor);
    let catchUp = 0;
    if (scale.mode === "retroactive" && index > 0) {
      const due = dealAmountsMinor
        .slice(0, index)
        .reduce((sum, previous) => sum + tierAmountMinor(tier, previous), 0);
      catchUp = Math.max(due - computed, 0);
    }
    const amount = tierAmount + catchUp;
    computed += amount;
    results.push({
      rank: index + 1,
      baseMinor,
      tierIndex,
      tierAmountMinor: tierAmount,
      catchUpMinor: catchUp,
      amountMinor: amount,
    });
  });
  return results;
}

/**
 * reffo service fee of a monthly debit via reffo for the given per-partner amounts.
 * Mirrors `private.commission_collection_fee` (database).
 */
export function collectionFeeMinor(
  partnerAmountsMinor: number[],
  schedule: { partnerRateBps: number; partnerMinMinor: number },
): number {
  return partnerAmountsMinor.reduce(
    (fee, amount) =>
      fee +
      Math.max(schedule.partnerMinMinor, Math.ceil((amount * schedule.partnerRateBps) / 10000)),
    0,
  );
}
