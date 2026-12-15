import "server-only";
import { z } from "zod";
import { env } from "@/config/env";
import { cronJob } from "@/lib/http/cron";
import { authed } from "@/lib/http/route";
import { noContent, ok } from "@/lib/http/response";
import { commissionCollectionsService } from "./commission-collections.service";

const syncMandateSchema = z.object({ sessionId: z.string().regex(/^cs_[A-Za-z0-9_]+$/) });

export const getCommissionMandate = authed(async (ctx) =>
  ok(await commissionCollectionsService.getMandate(ctx, ctx.params.orgId ?? "")),
);

export const startCommissionMandate = authed(
  async (ctx) => ok(await commissionCollectionsService.startMandate(ctx, ctx.params.orgId ?? "")),
  { rateLimit: "sensitive" },
);

export const syncCommissionMandate = authed(async (ctx) => {
  const { sessionId } = await ctx.body(syncMandateSchema);
  await commissionCollectionsService.syncMandate(ctx, ctx.params.orgId ?? "", sessionId);
  return noContent();
});

export const listCommissionCollections = authed(async (ctx) =>
  ok(await commissionCollectionsService.listCollections(ctx, ctx.params.orgId ?? "")),
);

/** Vercel Cron (daily): monthly debits via reffo. `Authorization: Bearer $CRON_SECRET`. */
export const runCommissionCollections = cronJob(
  "/v1/cron/commission-collections",
  (log) => commissionCollectionsService.run(log),
  { ready: () => Boolean(env().STRIPE_SECRET_KEY) },
);
