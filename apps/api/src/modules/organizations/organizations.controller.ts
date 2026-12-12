import "server-only";
import {
  analyticsQuerySchema,
  createOrganizationSchema,
  updateOrganizationSchema,
} from "@reffo/validation";
import { authed } from "@/lib/http/route";
import { created, ok } from "@/lib/http/response";
import { organizationsService } from "./organizations.service";

export const listOrganizations = authed(async (ctx) => ok(await organizationsService.list(ctx)));

export const createOrganization = authed(
  async (ctx) => {
    const organization = await organizationsService.create(
      ctx,
      await ctx.body(createOrganizationSchema),
    );
    return created(organization, `/v1/organizations/${organization.id}`);
  },
  { rateLimit: "sensitive" },
);

export const getOrganization = authed(async (ctx) =>
  ok(await organizationsService.get(ctx, ctx.params.orgId ?? "")),
);

export const getDashboard = authed(async (ctx) =>
  ok(await organizationsService.dashboard(ctx, ctx.params.orgId ?? "")),
);

export const getAnalytics = authed(async (ctx) =>
  ok(
    await organizationsService.analytics(
      ctx,
      ctx.params.orgId ?? "",
      ctx.query(analyticsQuerySchema).period,
    ),
  ),
);

export const updateOrganization = authed(async (ctx) =>
  ok(
    await organizationsService.update(
      ctx,
      ctx.params.orgId ?? "",
      await ctx.body(updateOrganizationSchema),
    ),
  ),
);
