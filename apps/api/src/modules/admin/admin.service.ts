import "server-only";
import { createServiceClient, type DbClient } from "@reffo/database";
import type {
  AdminCollection,
  AdminCompanyInvitation,
  AdminOrganizationDetail,
  AdminOrganizationSummary,
  AdminOverview,
  AdminSettings,
  AdminUserDetail,
  AdminUserSummary,
} from "@reffo/types";
import type {
  AdminCompanyInvitationInput,
  AdminFeeScheduleInput,
  AdminFreeTierInput,
  AdminGrantLicenseInput,
  AdminOrganizationStatusInput,
} from "@reffo/validation";
import { uuidSchema } from "@reffo/validation";
import { databaseConfig, env } from "@/config/env";
import { AppError } from "@/errors/app-error";
import { type Email, sendEmail } from "@/integrations/email";
import type { AuthedContext } from "@/lib/http/route";

/**
 * Back-office read models and actions. Every RPC re-checks the platform admin role in the
 * database; writes also require the super_admin role.
 */

type Page<T> = { items: T[]; total: number };

const camel = (key: string) => key.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** snake_case jsonb from the admin_* functions to the v1 camelCase projection. */
function camelize<T>(value: unknown): T {
  if (Array.isArray(value)) return value.map((v) => camelize(v)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [camel(k), k === "metadata" ? v : camelize(v)]),
    ) as T;
  }
  return value as T;
}

/** Lifetime licenses end at Postgres `infinity`, exposed as null. */
const finiteDate = (value: string | null) => (value === "infinity" ? null : value);

function id(raw: string) {
  const parsed = uuidSchema.safeParse(raw);
  if (!parsed.success) throw new AppError("NOT_FOUND");
  return parsed.data;
}

async function rpc<T>(ctx: AuthedContext, fn: string, args: Record<string, unknown> = {}) {
  const { data, error } = await (
    ctx.db.rpc as unknown as (
      fn: string,
      args: Record<string, unknown>,
    ) => Promise<{ data: unknown; error: unknown }>
  )(fn, args);
  if (error) throw error;
  return data as T;
}

async function detail<T>(ctx: AuthedContext, fn: string, args: Record<string, unknown>) {
  const data = await rpc<unknown>(ctx, fn, args);
  if (!data) throw new AppError("NOT_FOUND");
  return camelize<T>(data);
}

let client: DbClient | undefined;
const service = () => (client ??= createServiceClient(databaseConfig()));

/** New accounts get an invite link, existing ones a recovery link: both open the password form. */
async function passwordLink(email: string) {
  const auth = service().auth.admin;
  let created = true;
  let result = await auth.generateLink({ type: "invite", email });
  if (result.error?.code === "email_exists") {
    created = false;
    result = await auth.generateLink({ type: "recovery", email });
  }
  if (result.error || !result.data.properties) throw result.error ?? new AppError("INTERNAL_ERROR");
  const { hashed_token: tokenHash, verification_type: type } = result.data.properties;
  const url = new URL("/auth/callback", env().NEXT_PUBLIC_COMPANY_APP_URL);
  url.searchParams.set("token_hash", tokenHash);
  url.searchParams.set("type", type);
  url.searchParams.set("next", "/reset-password");
  return { userId: result.data.user.id, created, link: url.toString() };
}

function invitationEmail(to: string, link: string): Email {
  return {
    to,
    subject: "Votre accès à Reffo",
    content: {
      preheader: "Choisissez votre mot de passe pour accéder à votre espace Reffo.",
      title: "Bienvenue sur Reffo",
      paragraphs: [
        "Bonjour,",
        "L'équipe Reffo vous a ouvert un accès pour gérer vos apporteurs d'affaires : suivi des affaires transmises, commissions et paiements, au même endroit.",
        "Choisissez votre mot de passe pour commencer.",
      ],
      action: { label: "Choisir mon mot de passe", url: link },
      note: "Ce lien est à usage unique et expire rapidement. S'il ne fonctionne plus, cliquez sur « Mot de passe oublié » sur la page de connexion.",
      reason:
        "Vous recevez cet e-mail car l'équipe Reffo vous a invité à créer un espace entreprise.",
    },
  };
}

type ListQuery = { page: number; pageSize: number; search?: string };

export const adminService = {
  async overview(ctx: AuthedContext): Promise<AdminOverview> {
    return camelize(await rpc(ctx, "admin_overview"));
  },

  async organizations(
    ctx: AuthedContext,
    query: ListQuery & { access?: string },
  ): Promise<Page<AdminOrganizationSummary>> {
    return camelize(
      await rpc(ctx, "admin_organizations", {
        p_search: query.search || null,
        p_access: query.access ?? null,
        p_page: query.page,
        p_page_size: query.pageSize,
      }),
    );
  },

  async organization(ctx: AuthedContext, rawId: string): Promise<AdminOrganizationDetail> {
    const org = await detail<AdminOrganizationDetail>(ctx, "admin_organization", {
      p_organization_id: id(rawId),
    });
    return {
      ...org,
      overrides: org.overrides.map((o) => ({ ...o, endsAt: finiteDate(o.endsAt) })),
    };
  },

  async users(ctx: AuthedContext, query: ListQuery): Promise<Page<AdminUserSummary>> {
    return camelize(
      await rpc(ctx, "admin_users", {
        p_search: query.search || null,
        p_page: query.page,
        p_page_size: query.pageSize,
      }),
    );
  },

  user(ctx: AuthedContext, rawId: string): Promise<AdminUserDetail> {
    return detail(ctx, "admin_user", { p_user_id: id(rawId) });
  },

  async collections(
    ctx: AuthedContext,
    query: ListQuery & { status?: string },
  ): Promise<Page<AdminCollection>> {
    return camelize(
      await rpc(ctx, "admin_commission_collections", {
        p_status: query.status ?? null,
        p_page: query.page,
        p_page_size: query.pageSize,
      }),
    );
  },

  async settings(ctx: AuthedContext): Promise<AdminSettings> {
    return camelize(await rpc(ctx, "admin_settings"));
  },

  async setOrganizationStatus(
    ctx: AuthedContext,
    rawId: string,
    input: AdminOrganizationStatusInput,
  ) {
    const organizationId = id(rawId);
    await rpc(ctx, "admin_set_organization_status", {
      p_organization_id: organizationId,
      p_status: input.status,
      p_reason: input.reason ?? null,
    });
    ctx.log.info("admin.organization_status", { organizationId, status: input.status });
  },

  async grantLicense(ctx: AuthedContext, rawId: string, input: AdminGrantLicenseInput) {
    const organizationId = id(rawId);
    const overrideId = await rpc<string>(ctx, "admin_grant_license", {
      p_organization_id: organizationId,
      p_ends_at: input.lifetime ? "infinity" : `${input.endsOn}T23:59:59Z`,
      p_reason: input.reason,
    });
    ctx.log.info("admin.license_granted", { organizationId, overrideId });
    return { id: overrideId };
  },

  async setFreeTier(ctx: AuthedContext, rawId: string, input: AdminFreeTierInput) {
    const organizationId = id(rawId);
    await rpc(ctx, "admin_set_free_tier", {
      p_organization_id: organizationId,
      p_ends_at: `${input.endsOn}T23:59:59Z`,
      p_reason: input.reason,
    });
    ctx.log.info("admin.free_tier_set", { organizationId, endsOn: input.endsOn });
  },

  async revokeOverride(ctx: AuthedContext, rawId: string) {
    const overrideId = id(rawId);
    await rpc(ctx, "admin_revoke_override", { p_override_id: overrideId });
    ctx.log.info("admin.override_revoked", { overrideId });
  },

  async updateFeeSchedule(ctx: AuthedContext, input: AdminFeeScheduleInput) {
    await rpc(ctx, "admin_update_fee_schedule", {
      p_partner_rate_bps: input.partnerRateBps,
      p_partner_min_minor: input.partnerMinMinor,
      p_terms_version: input.termsVersion,
    });
    ctx.log.info("admin.fee_schedule_updated", { ...input });
  },

  async inviteCompany(
    ctx: AuthedContext,
    input: AdminCompanyInvitationInput,
  ): Promise<AdminCompanyInvitation> {
    await rpc(ctx, "admin_require_writer");
    const { userId, created, link } = await passwordLink(input.email);
    await rpc(ctx, "admin_record_company_invitation", {
      p_user_id: userId,
      p_email: input.email,
      p_created: created,
      p_free_days: input.freeDays,
    });
    const emailed = await sendEmail(invitationEmail(input.email, link), ctx.log);
    if (!emailed && env().REFFO_ENV === "production") {
      throw new AppError("SERVICE_UNAVAILABLE", "L'e-mail d'invitation n'a pas pu être envoyé.");
    }
    ctx.log.info("admin.company_invited", { userId, created, emailed, freeDays: input.freeDays });
    return {
      email: input.email,
      created,
      emailed,
      freeDays: input.freeDays,
      ...(emailed ? {} : { devLink: link }),
    };
  },

  async setFeatureFlag(ctx: AuthedContext, key: string, enabled: boolean) {
    if (!/^[a-z0-9_]{1,64}$/.test(key)) throw new AppError("NOT_FOUND");
    await rpc(ctx, "admin_set_feature_flag", { p_key: key, p_enabled: enabled });
    ctx.log.info("admin.feature_flag", { key, enabled });
  },
};
