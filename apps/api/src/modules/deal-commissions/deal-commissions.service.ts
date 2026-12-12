import "server-only";
import type { CommissionCalculation, CommissionTier, DealCommission } from "@reffo/types";
import { uuidSchema } from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";
import {
  type StatementRefRow,
  toStatementRef,
} from "@/modules/commission-payments/commission-payments.service";
import { loadOrganizationAccess } from "@/modules/organizations/organizations.policy";

export type TierRow = {
  from: number;
  kind: CommissionTier["kind"];
  rate_percent: number | string | null;
  fixed_amount_minor: number | null;
  min_amount_minor: number | null;
  max_amount_minor: number | null;
};

export function toTier(row: TierRow): CommissionTier {
  return {
    from: Number(row.from),
    kind: row.kind,
    ratePercent: row.rate_percent == null ? null : Number(row.rate_percent),
    fixedAmountMinor: row.fixed_amount_minor ?? null,
    minAmountMinor: row.min_amount_minor ?? null,
    maxAmountMinor: row.max_amount_minor ?? null,
  };
}

type CalculationRow = {
  basis: CommissionCalculation["basis"];
  metric: CommissionCalculation["metric"];
  mode: CommissionCalculation["mode"];
  period: CommissionCalculation["period"];
  period_start: string | null;
  deal_rank: number;
  cumulative_revenue_minor: number | null;
  tier_index: number;
  tier_count: number;
  tier: TierRow;
  tier_amount_minor: number;
  catch_up_minor: number;
};

type CommissionRow = {
  amount_minor: number;
  paid_amount_minor: number;
  currency: DealCommission["currency"];
  status: DealCommission["status"];
  base_amount_minor: number | null;
  calculation: Partial<CalculationRow> | null;
  created_at: string;
  client_paid_on: string | null;
  statement?: StatementRefRow | null;
};

function toCalculation(row: Partial<CalculationRow> | null): CommissionCalculation | null {
  if (!row?.tier || row.tier_index == null) return null;
  return {
    basis: row.basis ?? "fixed",
    metric: row.metric ?? "deal_count",
    mode: row.mode ?? "progressive",
    period: row.period ?? "none",
    periodStart: row.period_start ?? null,
    dealRank: row.deal_rank ?? 1,
    cumulativeRevenueMinor: row.cumulative_revenue_minor ?? null,
    tierIndex: row.tier_index,
    tierCount: row.tier_count ?? 1,
    tier: toTier(row.tier),
    tierAmountMinor: row.tier_amount_minor ?? 0,
    catchUpMinor: row.catch_up_minor ?? 0,
  };
}

function toDealCommission(row: CommissionRow): DealCommission {
  return {
    amountMinor: row.amount_minor,
    paidAmountMinor: row.paid_amount_minor,
    currency: row.currency,
    status: row.status,
    baseAmountMinor: row.base_amount_minor,
    calculation: toCalculation(row.calculation),
    createdAt: row.created_at,
    clientPaidOn: row.client_paid_on ?? null,
    ...(row.statement === undefined ? {} : { statement: toStatementRef(row.statement) }),
  };
}

const COLUMNS =
  "deal_id, amount_minor, paid_amount_minor, currency, status, base_amount_minor, calculation, created_at, client_paid_on";

export const dealCommissionsService = {
  /** Live commission per deal, keyed by deal id (empty without `commissions.read`). */
  async forCompany(
    ctx: AuthedContext,
    organizationId: string,
    dealIds?: string[],
  ): Promise<Map<string, DealCommission>> {
    const access = await loadOrganizationAccess(ctx, organizationId);
    if (!access.permissions.has("commissions.read")) return new Map();
    let query = ctx.db
      .from("commissions")
      .select(COLUMNS)
      .eq("organization_id", organizationId)
      .neq("status", "cancelled");
    if (dealIds) query = query.in("deal_id", dealIds);
    const { data, error } = await query;
    if (error) throw error;
    return new Map(
      (data ?? []).map((row) => [row.deal_id, toDealCommission(row as unknown as CommissionRow)]),
    );
  },

  /** Statement that paid a deal's commission (null when unpaid or without `payments.read`). */
  async statementForCompany(ctx: AuthedContext, dealId: string) {
    const { data, error } = await ctx.db.rpc("deal_commission_statement", { p_deal_id: dealId });
    if (error) throw error;
    return toStatementRef(data as StatementRefRow | null);
  },

  /** The company received its client's payment: the commission becomes payable. */
  async markClientPaid(ctx: AuthedContext, rawDealId: string, paidOn: string): Promise<void> {
    const dealId = uuidSchema.safeParse(rawDealId);
    if (!dealId.success) throw new AppError("NOT_FOUND");
    const { error } = await ctx.db.rpc("mark_deal_client_paid", {
      p_deal_id: dealId.data,
      p_paid_on: paidOn,
    });
    if (error) throw error;
    ctx.log.info("commissions.client_paid", { dealId: dealId.data });
  },

  async unmarkClientPaid(ctx: AuthedContext, rawDealId: string): Promise<void> {
    const dealId = uuidSchema.safeParse(rawDealId);
    if (!dealId.success) throw new AppError("NOT_FOUND");
    const { error } = await ctx.db.rpc("unmark_deal_client_paid", { p_deal_id: dealId.data });
    if (error) throw error;
    ctx.log.info("commissions.client_paid_undone", { dealId: dealId.data });
  },

  async getForPartner(ctx: AuthedContext, rawDealId: string): Promise<DealCommission | null> {
    const dealId = uuidSchema.safeParse(rawDealId);
    if (!dealId.success) throw new AppError("NOT_FOUND");
    const { data, error } = await ctx.db.rpc("partner_deal_commission", {
      p_deal_id: dealId.data,
    });
    if (error) throw error;
    return data ? toDealCommission(data as unknown as CommissionRow) : null;
  },
};
