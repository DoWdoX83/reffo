import "server-only";
import { updateDealProspectSchema, updateDealStageSchema } from "@reffo/validation";
import { authed } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { dealsService } from "./deals.service";

export const listDeals = authed(async (ctx) =>
  ok(await dealsService.list(ctx, ctx.params.orgId ?? "")),
);

export const listPipelineStages = authed(async (ctx) =>
  ok(await dealsService.stages(ctx, ctx.params.orgId ?? "")),
);

export const updateDealStage = authed(async (ctx) =>
  ok(
    await dealsService.updateStage(
      ctx,
      ctx.params.orgId ?? "",
      ctx.params.dealId ?? "",
      await ctx.body(updateDealStageSchema),
    ),
  ),
);

export const updateDealProspect = authed(
  async (ctx) =>
    ok(
      await dealsService.updateProspect(
        ctx,
        ctx.params.orgId ?? "",
        ctx.params.dealId ?? "",
        await ctx.body(updateDealProspectSchema),
      ),
    ),
  { rateLimit: "write" },
);

export const getDeal = authed(async (ctx) =>
  ok(await dealsService.get(ctx, ctx.params.orgId ?? "", ctx.params.dealId ?? "")),
);
