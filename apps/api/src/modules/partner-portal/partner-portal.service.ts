import "server-only";
import type {
  DealStageEvent,
  PartnerDeal,
  PartnerDealDetail,
  PartnerDealType,
  PendingPartnerInvitation,
} from "@reffo/types";
import {
  submitPartnerDealSchema,
  uuidSchema,
  type SubmitPartnerDealInput,
} from "@reffo/validation";
import { after } from "next/server";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";
import { crmIntegrationsService } from "@/modules/crm-integrations/crm-integrations.service";

type DealRow = {
  id: string;
  organization_id: string;
  organization_name: string;
  partner_id: string;
  reference: string;
  title: string;
  prospect_name: string;
  prospect_company: string | null;
  deal_type: string | null;
  stage_name: string;
  stage_category: PartnerDeal["stageCategory"];
  estimated_amount_minor: number | null;
  currency: PartnerDeal["currency"];
  created_at: string;
  updated_at: string;
};

type DealDetailRow = DealRow & {
  prospect_email: string | null;
  prospect_phone: string | null;
  description: string | null;
  source: PartnerDealDetail["source"];
  history: { stage_name: string; stage_category: DealStageEvent["stageCategory"]; at: string }[];
};

function toPartnerDeal(row: DealRow): PartnerDeal {
  return {
    id: row.id,
    organizationId: row.organization_id,
    organizationName: row.organization_name,
    partnerId: row.partner_id,
    reference: row.reference,
    title: row.title,
    prospectName: row.prospect_name,
    prospectCompany: row.prospect_company,
    dealType: row.deal_type,
    stageName: row.stage_name,
    stageCategory: row.stage_category,
    estimatedAmountMinor: row.estimated_amount_minor,
    currency: row.currency,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toPartnerDealDetail(row: DealDetailRow): PartnerDealDetail {
  return {
    ...toPartnerDeal(row),
    prospectEmail: row.prospect_email,
    prospectPhone: row.prospect_phone,
    description: row.description,
    source: row.source,
    history: row.history.map((h) => ({
      stageName: h.stage_name,
      stageCategory: h.stage_category,
      at: h.at,
    })),
  };
}

function parseId(raw: string) {
  const id = uuidSchema.safeParse(raw);
  if (!id.success) throw new AppError("NOT_FOUND");
  return id.data;
}

/** Partner-facing reads and writes: every call is scoped by SECURITY DEFINER functions. */
export const partnerPortalService = {
  async listDeals(ctx: AuthedContext): Promise<PartnerDeal[]> {
    const { data, error } = await ctx.db.rpc("my_partner_deals");
    if (error) throw error;
    return (data ?? []).map((row) => toPartnerDeal(row as unknown as DealRow));
  },

  async getDeal(ctx: AuthedContext, rawId: string): Promise<PartnerDealDetail> {
    const { data, error } = await ctx.db.rpc("my_partner_deal", { p_deal_id: parseId(rawId) });
    if (error) throw error;
    if (!data) throw new AppError("NOT_FOUND");
    return toPartnerDealDetail(data as unknown as DealDetailRow);
  },

  async submitDeal(
    ctx: AuthedContext,
    rawInput: SubmitPartnerDealInput,
  ): Promise<PartnerDealDetail> {
    const input = submitPartnerDealSchema.parse(rawInput);
    const { data: id, error } = await ctx.db.rpc("submit_partner_deal", {
      p_partner_id: input.partnerId,
      p_title: input.title,
      p_prospect_name: input.prospectName,
      p_prospect_company: input.prospectCompany,
      p_prospect_email: input.prospectEmail,
      p_prospect_phone: input.prospectPhone,
      p_description: input.description,
      p_deal_type_id: input.dealTypeId,
      p_estimated_amount_minor: input.estimatedAmountMinor,
      p_prospect_consent: input.prospectConsent,
    });
    if (error) throw error;
    after(() => crmIntegrationsService.deliverDealSubmitted(id, ctx.log));
    return this.getDeal(ctx, id);
  },

  async dealTypes(ctx: AuthedContext, rawPartnerId: string): Promise<PartnerDealType[]> {
    const { data, error } = await ctx.db.rpc("partner_deal_types", {
      p_partner_id: parseId(rawPartnerId),
    });
    if (error) throw error;
    return data ?? [];
  },

  async pendingInvitations(ctx: AuthedContext): Promise<PendingPartnerInvitation[]> {
    const { data, error } = await ctx.db.rpc("my_pending_partner_invitations");
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: row.id,
      partnerId: row.partner_id,
      contractId: row.contract_id,
      organizationName: row.organization_name,
      partnerDisplayName: row.partner_display_name,
      expiresAt: row.expires_at,
      createdAt: row.created_at,
    }));
  },

  async acceptInvitation(ctx: AuthedContext, rawId: string) {
    const { data, error } = await ctx.db.rpc("accept_partner_invitation", {
      p_invitation_id: parseId(rawId),
    });
    if (error) throw error;
    const result = data as { organization_id: string; partner_id: string };
    return { organizationId: result.organization_id, partnerId: result.partner_id };
  },
};
