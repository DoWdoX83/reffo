import "server-only";
import { createContractSchema, signContractSchema } from "@reffo/validation";
import { authed } from "@/lib/http/route";
import { created, ok } from "@/lib/http/response";
import { contractsService } from "./contracts.service";

const org = (ctx: { params: Record<string, string> }) => ctx.params.orgId ?? "";
const partner = (ctx: { params: Record<string, string> }) => ctx.params.partnerId ?? "";
const invitation = (ctx: { params: Record<string, string> }) => ctx.params.invitationId ?? "";

export const getPartnerContract = authed(async (ctx) =>
  ok(await contractsService.getForPartner(ctx, org(ctx), partner(ctx))),
);

export const createPartnerContract = authed(async (ctx) =>
  created(
    await contractsService.create(
      ctx,
      org(ctx),
      partner(ctx),
      await ctx.body(createContractSchema),
    ),
  ),
);

export const companyContractChallenge = authed(
  async (ctx) => ok(await contractsService.companyChallenge(ctx, org(ctx), partner(ctx))),
  { rateLimit: "sensitive" },
);

export const companySignContract = authed(
  async (ctx) =>
    ok(
      await contractsService.companySign(
        ctx,
        org(ctx),
        partner(ctx),
        await ctx.body(signContractSchema),
      ),
    ),
  { rateLimit: "sensitive" },
);

export const getInvitationContract = authed(async (ctx) =>
  ok(await contractsService.getForInvitation(ctx, invitation(ctx))),
);

export const partnerContractChallenge = authed(
  async (ctx) => ok(await contractsService.partnerChallenge(ctx, invitation(ctx))),
  { rateLimit: "sensitive" },
);

export const partnerSignContract = authed(
  async (ctx) =>
    ok(
      await contractsService.partnerSignAndJoin(
        ctx,
        invitation(ctx),
        await ctx.body(signContractSchema),
      ),
    ),
  { rateLimit: "sensitive" },
);

export const getRelationshipContract = authed(async (ctx) =>
  ok(await contractsService.getForRelationship(ctx, partner(ctx))),
);
