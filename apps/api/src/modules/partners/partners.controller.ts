import "server-only";
import { createPartnerSchema, listPartnersQuerySchema } from "@reffo/validation";
import { authed } from "@/lib/http/route";
import { created, noContent, ok, paginated } from "@/lib/http/response";
import { partnersService } from "./partners.service";

export const listPartners = authed(async (ctx) => {
  const { items, meta } = await partnersService.list(
    ctx,
    ctx.params.orgId ?? "",
    ctx.query(listPartnersQuerySchema),
  );
  return paginated(items, meta);
});

export const createPartner = authed(async (ctx) => {
  const orgId = ctx.params.orgId ?? "";
  const partner = await partnersService.create(ctx, orgId, await ctx.body(createPartnerSchema));
  return created(partner, `/v1/organizations/${orgId}/partners/${partner.id}`);
});

export const getPartner = authed(async (ctx) =>
  ok(await partnersService.get(ctx, ctx.params.orgId ?? "", ctx.params.partnerId ?? "")),
);

export const deletePartner = authed(async (ctx) => {
  await partnersService.remove(ctx, ctx.params.orgId ?? "", ctx.params.partnerId ?? "");
  return noContent();
});
