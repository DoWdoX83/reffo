import "server-only";
import type {
  CommissionStatementRef,
  CompanyDeal,
  CompanyDealDetail,
  DealCommission,
  PipelineStage,
} from "@reffo/types";
import {
  updateDealProspectSchema,
  updateDealStageSchema,
  uuidSchema,
  type UpdateDealProspectInput,
  type UpdateDealStageInput,
} from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";
import { dealCommissionsService } from "@/modules/deal-commissions/deal-commissions.service";
import { requirePermission, requireWrite } from "@/modules/organizations/organizations.policy";

const DEAL_COLUMNS =
  "id, reference, title, prospect_name, prospect_company, partner_id, stage_id, source, estimated_amount_minor, final_amount_minor, currency, created_at, partners(display_name), deal_types(name)";

type DealRow = {
  id: string;
  reference: string;
  title: string;
  prospect_name: string;
  prospect_company: string | null;
  partner_id: string;
  stage_id: string;
  source: CompanyDeal["source"];
  estimated_amount_minor: number | null;
  final_amount_minor: number | null;
  currency: CompanyDeal["currency"];
  created_at: string;
  partners: { display_name: string } | null;
  deal_types: { name: string } | null;
};

function toCompanyDeal(row: DealRow, commission: CompanyDeal["commission"]): CompanyDeal {
  return {
    id: row.id,
    reference: row.reference,
    title: row.title,
    prospectName: row.prospect_name,
    prospectCompany: row.prospect_company,
    partnerId: row.partner_id,
    partnerName: row.partners?.display_name ?? "",
    dealType: row.deal_types?.name ?? null,
    stageId: row.stage_id,
    source: row.source,
    estimatedAmountMinor: row.estimated_amount_minor,
    finalAmountMinor: row.final_amount_minor,
    currency: row.currency,
    createdAt: row.created_at,
    commission,
  };
}

export const dealsService = {
  async list(ctx: AuthedContext, organizationId: string): Promise<CompanyDeal[]> {
    const access = await requirePermission(ctx, organizationId, "deals.read");
    const [{ data, error }, commissions] = await Promise.all([
      ctx.db
        .from("deals")
        .select(DEAL_COLUMNS)
        .eq("organization_id", access.organizationId)
        .is("archived_at", null)
        .order("created_at", { ascending: false })
        .limit(500),
      dealCommissionsService.forCompany(ctx, access.organizationId),
    ]);
    if (error) throw error;
    return (data ?? []).map((row) =>
      toCompanyDeal(row as unknown as DealRow, commissions.get(row.id) ?? null),
    );
  },

  async get(
    ctx: AuthedContext,
    organizationId: string,
    rawDealId: string,
  ): Promise<CompanyDealDetail> {
    const access = await requirePermission(ctx, organizationId, "deals.read");
    const dealId = uuidSchema.safeParse(rawDealId);
    if (!dealId.success) throw new AppError("NOT_FOUND");

    const [deal, history, commissions, statement] = await Promise.all([
      ctx.db
        .from("deals")
        .select(`${DEAL_COLUMNS}, prospect_email, prospect_phone, description`)
        .eq("organization_id", access.organizationId)
        .eq("id", dealId.data)
        .is("archived_at", null)
        .maybeSingle(),
      ctx.db
        .from("deal_status_history")
        .select("to_stage_id, to_category, created_at")
        .eq("organization_id", access.organizationId)
        .eq("deal_id", dealId.data)
        .order("created_at"),
      dealCommissionsService.forCompany(ctx, access.organizationId, [dealId.data]),
      dealCommissionsService.statementForCompany(ctx, dealId.data),
    ]);
    if (deal.error) throw deal.error;
    if (history.error) throw history.error;
    if (!deal.data) throw new AppError("NOT_FOUND");

    const stageIds = [...new Set((history.data ?? []).map((h) => h.to_stage_id))];
    const { data: stages, error } = stageIds.length
      ? await ctx.db.from("pipeline_stages").select("id, name").in("id", stageIds)
      : { data: [], error: null };
    if (error) throw error;
    const names = new Map((stages ?? []).map((s) => [s.id, s.name]));

    const row = deal.data as unknown as DealRow & {
      prospect_email: string | null;
      prospect_phone: string | null;
      description: string | null;
    };
    return {
      ...toCompanyDeal(row, withStatement(commissions.get(row.id), statement)),
      prospectEmail: row.prospect_email,
      prospectPhone: row.prospect_phone,
      description: row.description,
      history: (history.data ?? []).map((h) => ({
        stageName: names.get(h.to_stage_id) ?? "",
        stageCategory: h.to_category,
        at: h.created_at,
      })),
    };
  },

  /** Stages of the default pipeline, in order. */
  async stages(ctx: AuthedContext, organizationId: string): Promise<PipelineStage[]> {
    const access = await requirePermission(ctx, organizationId, "deals.read");
    const { data, error } = await ctx.db
      .from("pipeline_stages")
      .select("id, name, category, position, pipelines!inner(is_default)")
      .eq("organization_id", access.organizationId)
      .eq("pipelines.is_default", true)
      .is("archived_at", null)
      .order("position");
    if (error) throw error;
    return (data ?? []).map(({ id, name, category, position }) => ({
      id,
      name,
      category,
      position,
    }));
  },

  async updateStage(
    ctx: AuthedContext,
    organizationId: string,
    rawDealId: string,
    rawInput: UpdateDealStageInput,
  ): Promise<CompanyDeal> {
    const access = await requireWrite(ctx, organizationId, "deals.update");
    const dealId = uuidSchema.safeParse(rawDealId);
    if (!dealId.success) throw new AppError("NOT_FOUND");
    const input = updateDealStageSchema.parse(rawInput);

    const { data, error } = await ctx.db
      .from("deals")
      .update({
        stage_id: input.stageId,
        ...(input.finalAmountMinor !== undefined && { final_amount_minor: input.finalAmountMinor }),
      })
      .eq("organization_id", access.organizationId)
      .eq("id", dealId.data)
      .select(DEAL_COLUMNS)
      .maybeSingle();
    if (error?.code === "23503") {
      throw new AppError(
        "VALIDATION_ERROR",
        "Cette étape n'appartient pas au pipeline de l'affaire.",
      );
    }
    if (error) throw error;
    if (!data) throw new AppError("NOT_FOUND");
    const commissions = await dealCommissionsService.forCompany(ctx, access.organizationId, [
      dealId.data,
    ]);
    return toCompanyDeal(data as unknown as DealRow, commissions.get(dealId.data) ?? null);
  },

  async updateProspect(
    ctx: AuthedContext,
    organizationId: string,
    rawDealId: string,
    rawInput: UpdateDealProspectInput,
  ): Promise<CompanyDealDetail> {
    const access = await requireWrite(ctx, organizationId, "deals.update");
    const dealId = uuidSchema.safeParse(rawDealId);
    if (!dealId.success) throw new AppError("NOT_FOUND");
    const input = updateDealProspectSchema.parse(rawInput);

    const { data, error } = await ctx.db
      .from("deals")
      .update({
        prospect_name: input.prospectName,
        prospect_company: input.prospectCompany ?? null,
        prospect_email: input.prospectEmail ?? null,
        prospect_phone: input.prospectPhone ?? null,
      })
      .eq("organization_id", access.organizationId)
      .eq("id", dealId.data)
      .is("archived_at", null)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new AppError("NOT_FOUND");

    const audit = await ctx.db.rpc("record_audit_event", {
      p_organization_id: access.organizationId,
      p_action: "deal.prospect_updated",
      p_entity_type: "deal",
      p_entity_id: dealId.data,
      p_metadata: {},
    });
    if (audit.error) ctx.log.warn("audit.failed", { code: audit.error.code });

    return this.get(ctx, access.organizationId, dealId.data);
  },
};

function withStatement(
  commission: DealCommission | undefined,
  statement: CommissionStatementRef | null,
): DealCommission | null {
  return commission ? { ...commission, statement } : null;
}
