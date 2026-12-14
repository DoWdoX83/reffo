import "server-only";
import { crmIntegrationSchema } from "@reffo/validation";
import { authed } from "@/lib/http/route";
import { created, noContent, ok } from "@/lib/http/response";
import { crmIntegrationsService } from "./crm-integrations.service";

export const getCrmIntegration = authed(async (ctx) =>
  ok(await crmIntegrationsService.get(ctx, ctx.params.orgId ?? "")),
);

export const saveCrmIntegration = authed(
  async (ctx) =>
    ok(
      await crmIntegrationsService.save(
        ctx,
        ctx.params.orgId ?? "",
        await ctx.body(crmIntegrationSchema),
      ),
    ),
  { rateLimit: "write" },
);

export const deleteCrmIntegration = authed(
  async (ctx) => {
    await crmIntegrationsService.remove(ctx, ctx.params.orgId ?? "");
    return noContent();
  },
  { rateLimit: "write" },
);

export const testCrmIntegration = authed(
  async (ctx) => created(await crmIntegrationsService.test(ctx, ctx.params.orgId ?? "")),
  { rateLimit: "sensitive" },
);

export const listCrmDeliveries = authed(async (ctx) =>
  ok(await crmIntegrationsService.deliveries(ctx, ctx.params.orgId ?? "")),
);

export const retryCrmDelivery = authed(
  async (ctx) =>
    created(
      await crmIntegrationsService.retry(ctx, ctx.params.orgId ?? "", ctx.params.deliveryId ?? ""),
    ),
  { rateLimit: "sensitive" },
);
