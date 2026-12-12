import "server-only";
import type { CompanyDeal, PipelineStage } from "@reffo/types";
import { updateDealStageSchema, uuidSchema, type UpdateDealStageInput } from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";
import { requirePermission, requireWrite } from "@/modules/organizations/organizations.policy";

const DEAL_COLUMNS =
  "id, reference, title, prospect_name, prospect_company, partner_id, stage_id, source, estimated_amount_minor, currency, created_at, partners(display_name), deal_types(name)";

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
  currency: CompanyDeal["currency"];
  created_at: string;
  partners: { display_name: string } | null;
  deal_types: { name: string } | null;
};

function toCompanyDeal(row: DealRow): CompanyDeal {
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
    currency: row.currency,
    createdAt: row.created_at,
  };
}

export const dealsService = {
  async list(ctx: AuthedContext, organizationId: string): Promise<CompanyDeal[]> {
    const access = await requirePermission(ctx, organizationId, "deals.read");
    const { data, error } = await ctx.db
      .from("deals")
      .select(DEAL_COLUMNS)
      .eq("organization_id", access.organizationId)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return (data ?? []).map((row) => toCompanyDeal(row as unknown as DealRow));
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
      .update({ stage_id: input.stageId })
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
    return toCompanyDeal(data as unknown as DealRow);
  },
};
