import "server-only";
import { clientPaymentSchema, uuidSchema } from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import { type AuthedContext, authed } from "@/lib/http/route";
import { noContent, ok } from "@/lib/http/response";
import { requirePermission } from "@/modules/organizations/organizations.policy";
import { dealCommissionsService } from "./deal-commissions.service";

export const getPartnerDealCommission = authed(async (ctx) =>
  ok(await dealCommissionsService.getForPartner(ctx, ctx.params.dealId ?? "")),
);

/** Organization-scoped: the deal must belong to the organization in the path. */
async function companyDeal(ctx: AuthedContext) {
  const access = await requirePermission(ctx, ctx.params.orgId ?? "", "commissions.read");
  const dealId = uuidSchema.safeParse(ctx.params.dealId);
  if (!dealId.success) throw new AppError("NOT_FOUND");
  const { data, error } = await ctx.db
    .from("deals")
    .select("id")
    .eq("organization_id", access.organizationId)
    .eq("id", dealId.data)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError("NOT_FOUND");
  return data.id;
}

export const markClientPaid = authed(async (ctx) => {
  const dealId = await companyDeal(ctx);
  const { paidOn } = await ctx.body(clientPaymentSchema);
  await dealCommissionsService.markClientPaid(ctx, dealId, paidOn);
  return noContent();
});

export const unmarkClientPaid = authed(async (ctx) => {
  await dealCommissionsService.unmarkClientPaid(ctx, await companyDeal(ctx));
  return noContent();
});
