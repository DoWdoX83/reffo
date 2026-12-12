import "server-only";
import { submitPartnerDealSchema } from "@reffo/validation";
import { authed } from "@/lib/http/route";
import { created, ok } from "@/lib/http/response";
import { partnerPortalService } from "./partner-portal.service";

export const listPartnerDeals = authed(async (ctx) =>
  ok(await partnerPortalService.listDeals(ctx)),
);

export const submitPartnerDeal = authed(async (ctx) => {
  const deal = await partnerPortalService.submitDeal(ctx, await ctx.body(submitPartnerDealSchema));
  return created(deal, `/v1/partner/deals/${deal.id}`);
});

export const getPartnerDeal = authed(async (ctx) =>
  ok(await partnerPortalService.getDeal(ctx, ctx.params.dealId ?? "")),
);

export const listPartnerDealTypes = authed(async (ctx) =>
  ok(await partnerPortalService.dealTypes(ctx, ctx.params.partnerId ?? "")),
);

export const listPendingInvitations = authed(async (ctx) =>
  ok(await partnerPortalService.pendingInvitations(ctx)),
);

export const acceptPendingInvitation = authed(
  async (ctx) =>
    ok(await partnerPortalService.acceptInvitation(ctx, ctx.params.invitationId ?? "")),
  { rateLimit: "sensitive" },
);
