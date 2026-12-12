import "server-only";
import {
  adminCollectionsQuerySchema,
  adminCompanyInvitationSchema,
  adminFeatureFlagSchema,
  adminFeeScheduleSchema,
  adminFreeTierSchema,
  adminGrantLicenseSchema,
  adminOrganizationStatusSchema,
  adminOrganizationsQuerySchema,
  adminUsersQuerySchema,
} from "@reffo/validation";
import { authed } from "@/lib/http/route";
import { created, noContent, ok, paginated, paginationMeta } from "@/lib/http/response";
import { adminService } from "./admin.service";

const admin = {} as const;
const adminWrite = { rateLimit: "sensitive" } as const;

export const getAdminOverview = authed(async (ctx) => ok(await adminService.overview(ctx)), admin);

export const listAdminOrganizations = authed(async (ctx) => {
  const query = ctx.query(adminOrganizationsQuerySchema);
  const { items, total } = await adminService.organizations(ctx, query);
  return paginated(items, paginationMeta(query.page, query.pageSize, total));
}, admin);

export const getAdminOrganization = authed(
  async (ctx) => ok(await adminService.organization(ctx, ctx.params.organizationId ?? "")),
  admin,
);

export const setAdminOrganizationStatus = authed(async (ctx) => {
  await adminService.setOrganizationStatus(
    ctx,
    ctx.params.organizationId ?? "",
    await ctx.body(adminOrganizationStatusSchema),
  );
  return noContent();
}, adminWrite);

export const grantAdminLicense = authed(
  async (ctx) =>
    created(
      await adminService.grantLicense(
        ctx,
        ctx.params.organizationId ?? "",
        await ctx.body(adminGrantLicenseSchema),
      ),
    ),
  adminWrite,
);

export const setAdminFreeTier = authed(async (ctx) => {
  await adminService.setFreeTier(
    ctx,
    ctx.params.organizationId ?? "",
    await ctx.body(adminFreeTierSchema),
  );
  return noContent();
}, adminWrite);

export const revokeAdminOverride = authed(async (ctx) => {
  await adminService.revokeOverride(ctx, ctx.params.overrideId ?? "");
  return noContent();
}, adminWrite);

export const listAdminUsers = authed(async (ctx) => {
  const query = ctx.query(adminUsersQuerySchema);
  const { items, total } = await adminService.users(ctx, query);
  return paginated(items, paginationMeta(query.page, query.pageSize, total));
}, admin);

export const getAdminUser = authed(
  async (ctx) => ok(await adminService.user(ctx, ctx.params.userId ?? "")),
  admin,
);

export const listAdminCollections = authed(async (ctx) => {
  const query = ctx.query(adminCollectionsQuerySchema);
  const { items, total } = await adminService.collections(ctx, query);
  return paginated(items, paginationMeta(query.page, query.pageSize, total));
}, admin);

export const getAdminSettings = authed(async (ctx) => ok(await adminService.settings(ctx)), admin);

export const updateAdminFeeSchedule = authed(async (ctx) => {
  await adminService.updateFeeSchedule(ctx, await ctx.body(adminFeeScheduleSchema));
  return noContent();
}, adminWrite);

export const setAdminFeatureFlag = authed(async (ctx) => {
  const { enabled } = await ctx.body(adminFeatureFlagSchema);
  await adminService.setFeatureFlag(ctx, ctx.params.key ?? "", enabled);
  return noContent();
}, adminWrite);

export const inviteAdminCompany = authed(
  async (ctx) =>
    created(await adminService.inviteCompany(ctx, await ctx.body(adminCompanyInvitationSchema))),
  adminWrite,
);
