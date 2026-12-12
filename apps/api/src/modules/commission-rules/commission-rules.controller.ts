import "server-only";
import { commissionRuleSchema } from "@reffo/validation";
import { authed } from "@/lib/http/route";
import { created, noContent, ok } from "@/lib/http/response";
import { commissionRulesService } from "./commission-rules.service";

export const listCommissionRules = authed(async (ctx) =>
  ok(await commissionRulesService.list(ctx, ctx.params.orgId ?? "")),
);

export const createCommissionRule = authed(async (ctx) =>
  created(
    await commissionRulesService.create(
      ctx,
      ctx.params.orgId ?? "",
      await ctx.body(commissionRuleSchema),
    ),
  ),
);

export const updateCommissionRule = authed(async (ctx) =>
  ok(
    await commissionRulesService.update(
      ctx,
      ctx.params.orgId ?? "",
      ctx.params.ruleId ?? "",
      await ctx.body(commissionRuleSchema),
    ),
  ),
);

export const archiveCommissionRule = authed(async (ctx) => {
  await commissionRulesService.archive(ctx, ctx.params.orgId ?? "", ctx.params.ruleId ?? "");
  return noContent();
});
