import "server-only";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env } from "@/config/env";
import { authed } from "@/lib/http/route";
import { noContent, ok } from "@/lib/http/response";
import { createLogger } from "@/lib/logger";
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

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

function authorized(request: Request, secret: string) {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Vercel Cron (daily): monthly debits via reffo. `Authorization: Bearer $CRON_SECRET`. */
export async function runCommissionCollections(request: Request): Promise<Response> {
  const log = createLogger({
    requestId: crypto.randomUUID(),
    path: "/v1/cron/commission-collections",
  });
  const secret = env().CRON_SECRET;
  if (!secret || !env().STRIPE_SECRET_KEY) {
    log.error("cron.not_configured");
    return json(503, { error: "not configured" });
  }
  if (!authorized(request, secret)) return json(401, { error: "unauthorized" });
  return json(200, await commissionCollectionsService.run(log));
}
