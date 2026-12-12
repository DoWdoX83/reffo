import "server-only";
import type { DbClient, Json } from "@reffo/database";
import type { CommissionRule } from "@reffo/types";
import { commissionRuleSchema, uuidSchema, type CommissionRuleInput } from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";
import { toTier, type TierRow } from "@/modules/deal-commissions/deal-commissions.service";
import { requirePermission, requireWrite } from "@/modules/organizations/organizations.policy";

const RULE_COLUMNS =
  "id, name, description, created_at, updated_at, version:commission_rule_versions!commission_rules_current_version_fk(id, version, basis, rate_percent, fixed_amount_minor, min_amount_minor, max_amount_minor, currency, tiers, tier_metric, tier_mode, tier_period)";

type RuleRow = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  version: {
    id: string;
    version: number;
    basis: CommissionRule["basis"];
    rate_percent: number | string | null;
    fixed_amount_minor: number | null;
    min_amount_minor: number | null;
    max_amount_minor: number | null;
    currency: CommissionRule["currency"] | null;
    tiers: TierRow[] | null;
    tier_metric: NonNullable<CommissionRule["tiered"]>["metric"] | null;
    tier_mode: NonNullable<CommissionRule["tiered"]>["mode"] | null;
    tier_period: NonNullable<CommissionRule["tiered"]>["period"] | null;
  } | null;
};

function toRule(row: RuleRow): CommissionRule | null {
  const v = row.version;
  if (!v) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    versionId: v.id,
    version: v.version,
    basis: v.basis,
    ratePercent: v.rate_percent === null ? null : Number(v.rate_percent),
    fixedAmountMinor: v.fixed_amount_minor,
    minAmountMinor: v.min_amount_minor,
    maxAmountMinor: v.max_amount_minor,
    tiered:
      v.tiers && v.tier_metric && v.tier_mode && v.tier_period
        ? {
            metric: v.tier_metric,
            mode: v.tier_mode,
            period: v.tier_period,
            tiers: v.tiers.map(toTier),
          }
        : null,
    currency: v.currency ?? "EUR",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function parseId(raw: string) {
  const id = uuidSchema.safeParse(raw);
  if (!id.success) throw new AppError("NOT_FOUND");
  return id.data;
}

/** Active rule with its current version, scoped to the organization (RLS applies). */
export async function findRule(db: DbClient, organizationId: string, ruleId: string) {
  const { data, error } = await db
    .from("commission_rules")
    .select(RULE_COLUMNS)
    .eq("organization_id", organizationId)
    .eq("id", ruleId)
    .is("archived_at", null)
    .maybeSingle();
  if (error) throw error;
  const rule = data ? toRule(data as unknown as RuleRow) : null;
  if (!rule) throw new AppError("NOT_FOUND", "Règle de commission introuvable.");
  return rule;
}

/** SQL null for optional numeric arguments (generated RPC types mark every argument required). */
const orNull = (value: number | undefined) => (value ?? null) as number;

function rpcArgs(input: CommissionRuleInput) {
  const v = commissionRuleSchema.parse(input);
  const percentage = v.basis === "revenue_percentage";
  const tiered = v.basis === "tiered" ? v.tiered : undefined;
  return {
    p_name: v.name,
    p_description: v.description ?? "",
    p_basis: v.basis,
    p_rate_percent: orNull(percentage ? v.ratePercent : undefined),
    p_fixed_amount_minor: orNull(v.basis === "fixed" ? v.fixedAmountMinor : undefined),
    p_min_amount_minor: orNull(percentage ? v.minAmountMinor : undefined),
    p_max_amount_minor: orNull(percentage ? v.maxAmountMinor : undefined),
    p_tiers: (tiered
      ? tiered.tiers.map((tier) => ({
          from: tier.from,
          kind: tier.kind,
          rate_percent: tier.ratePercent ?? null,
          fixed_amount_minor: tier.fixedAmountMinor ?? null,
          min_amount_minor: tier.minAmountMinor ?? null,
          max_amount_minor: tier.maxAmountMinor ?? null,
        }))
      : null) as unknown as Json,
    p_tier_metric: (tiered?.metric ?? null) as "deal_count",
    p_tier_mode: (tiered?.mode ?? null) as "progressive",
    p_tier_period: (tiered?.period ?? null) as "none",
  };
}

export const commissionRulesService = {
  async list(ctx: AuthedContext, organizationId: string): Promise<CommissionRule[]> {
    const access = await requirePermission(ctx, organizationId, "commission_rules.read");
    const { data, error } = await ctx.db
      .from("commission_rules")
      .select(RULE_COLUMNS)
      .eq("organization_id", access.organizationId)
      .is("archived_at", null)
      .order("created_at");
    if (error) throw error;
    return (data ?? [])
      .map((row) => toRule(row as unknown as RuleRow))
      .filter((r): r is CommissionRule => r !== null);
  },

  async create(
    ctx: AuthedContext,
    organizationId: string,
    input: CommissionRuleInput,
  ): Promise<CommissionRule> {
    const access = await requireWrite(ctx, organizationId, "commission_rules.manage");
    const { data: id, error } = await ctx.db.rpc("create_commission_rule", {
      p_organization_id: access.organizationId,
      ...rpcArgs(input),
    });
    if (error) throw error;
    return findRule(ctx.db, access.organizationId, id);
  },

  async update(
    ctx: AuthedContext,
    organizationId: string,
    rawRuleId: string,
    input: CommissionRuleInput,
  ): Promise<CommissionRule> {
    const access = await requireWrite(ctx, organizationId, "commission_rules.manage");
    const ruleId = parseId(rawRuleId);
    await findRule(ctx.db, access.organizationId, ruleId);
    const { error } = await ctx.db.rpc("update_commission_rule", {
      p_rule_id: ruleId,
      ...rpcArgs(input),
    });
    if (error) throw error;
    return findRule(ctx.db, access.organizationId, ruleId);
  },

  async archive(ctx: AuthedContext, organizationId: string, rawRuleId: string): Promise<void> {
    const access = await requireWrite(ctx, organizationId, "commission_rules.manage");
    const ruleId = parseId(rawRuleId);
    await findRule(ctx.db, access.organizationId, ruleId);
    const { error } = await ctx.db.rpc("archive_commission_rule", { p_rule_id: ruleId });
    if (error) throw error;
  },
};
