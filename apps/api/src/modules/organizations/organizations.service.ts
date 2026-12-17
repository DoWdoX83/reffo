import "server-only";
import type {
  AnalyticsPeriod,
  BillingOffer,
  CurrencyCode,
  MemberRole,
  OrganizationBilling,
  OrganizationAnalytics,
  OrganizationDashboard,
  OrganizationDetail,
  OrganizationSummary,
} from "@reffo/types";
import { nextMonthlyAnniversary, slugify } from "@reffo/utils";
import type { CreateOrganizationInput, UpdateOrganizationInput } from "@reffo/validation";
import { createOrganizationSchema, updateOrganizationSchema } from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";
import { prepareOutreachSignup, recordOutreachSignup } from "@/modules/prospecting/attribution";
import {
  type RawAnalytics,
  type RawDashboard,
  toOrganizationAnalytics,
  toOrganizationDashboard,
  toOrganizationDetail,
} from "./organizations.mapper";
import {
  loadOrganizationAccess,
  requireWrite,
  type OrganizationAccess,
} from "./organizations.policy";
import { organizationsRepository as repo } from "./organizations.repository";

function randomSuffix() {
  return crypto.randomUUID().slice(0, 6);
}

export const organizationsService = {
  async list(ctx: AuthedContext): Promise<OrganizationSummary[]> {
    const { data, error } = await repo.listMemberships(ctx.db, ctx.user.id);
    if (error) throw error;
    return (data ?? []).map((m) => ({
      id: m.organizations.id,
      name: m.organizations.name,
      slug: m.organizations.slug,
      status: m.organizations.status,
      role: m.role as MemberRole,
    }));
  },

  async get(ctx: AuthedContext, organizationId: string): Promise<OrganizationDetail> {
    const access = await loadOrganizationAccess(ctx, organizationId);
    const [org, member, stats] = await Promise.all([
      repo.findById(ctx.db, access.organizationId),
      repo.findRole(ctx.db, access.organizationId, ctx.user.id),
      repo.stats(ctx.db, access.organizationId),
    ]);
    if (org.error) throw org.error;
    if (member.error) throw member.error;
    if (stats.error) throw stats.error;
    if (!org.data || !member.data) throw new AppError("NOT_FOUND");
    const counts = (stats.data ?? {}) as { internal_members?: number; active_partners?: number };
    return toOrganizationDetail(
      org.data,
      member.data.role as MemberRole,
      access,
      {
        internalMembers: counts.internal_members ?? 0,
        activePartners: counts.active_partners ?? 0,
      },
      await this.billing(ctx, access),
    );
  },

  async dashboard(ctx: AuthedContext, organizationId: string): Promise<OrganizationDashboard> {
    const access = await loadOrganizationAccess(ctx, organizationId);
    const { data, error } = await repo.dashboard(ctx.db, access.organizationId);
    if (error) throw error;
    if (!data) throw new AppError("NOT_FOUND");
    return toOrganizationDashboard(data as unknown as RawDashboard);
  },

  async analytics(
    ctx: AuthedContext,
    organizationId: string,
    period: AnalyticsPeriod,
  ): Promise<OrganizationAnalytics> {
    const access = await loadOrganizationAccess(ctx, organizationId);
    if (!access.permissions.has("deals.read")) throw new AppError("FORBIDDEN");
    const { data, error } = await repo.analytics(ctx.db, access.organizationId, period);
    if (error) throw error;
    if (!data) throw new AppError("NOT_FOUND");
    return toOrganizationAnalytics(data as unknown as RawAnalytics);
  },

  async billing(
    ctx: AuthedContext,
    access: OrganizationAccess,
  ): Promise<OrganizationBilling | null> {
    if (!access.permissions.has("billing.read")) return null;
    const { data, error } = await repo.subscription(ctx.db, access.organizationId);
    if (error) throw error;
    if (!data?.plans) return null;
    // Stripe sets the period end; before Stripe, active subscriptions renew monthly from creation.
    const simulated = data.current_period_end === null;
    const nextPaymentAt =
      data.current_period_end ??
      (data.status === "active"
        ? nextMonthlyAnniversary(new Date(data.created_at)).toISOString()
        : null);
    const offers: BillingOffer[] = [
      { interval: "month", amountMinor: Number(data.plans.monthly_price_minor) },
    ];
    if (data.plans.yearly_price_minor !== null) {
      offers.push({ interval: "year", amountMinor: Number(data.plans.yearly_price_minor) });
    }
    const interval = data.billing_interval;
    return {
      status: data.status,
      amountMinor: (offers.find((o) => o.interval === interval) ?? offers[0]!).amountMinor,
      currency: data.plans.currency as CurrencyCode,
      nextPaymentAt: data.cancel_at_period_end ? null : nextPaymentAt,
      simulated,
      cancelAtPeriodEnd: data.cancel_at_period_end,
      interval,
      offers,
    };
  },

  async create(ctx: AuthedContext, rawInput: CreateOrganizationInput): Promise<OrganizationDetail> {
    const input = createOrganizationSchema.parse(rawInput);
    const baseSlug = input.slug ?? slugify(input.name);
    const outreach = await prepareOutreachSignup(ctx.user.id, ctx.log);

    // An explicit slug must be available; a derived one gets a random suffix on collision.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const slug = attempt === 0 ? baseSlug : `${baseSlug.slice(0, 41)}-${randomSuffix()}`;
      const { data, error } = await repo.create(ctx.db, {
        name: input.name,
        slug,
        industry: input.industry,
        currency: input.defaultCurrency,
        country: input.country,
      });
      if (!error && data) {
        await recordOutreachSignup(outreach, data, ctx.log);
        return this.get(ctx, data);
      }
      if (error?.code !== "23505" || input.slug) throw error;
    }
    throw new AppError("CONFLICT");
  },

  async update(
    ctx: AuthedContext,
    organizationId: string,
    rawInput: UpdateOrganizationInput,
  ): Promise<OrganizationDetail> {
    const access = await requireWrite(ctx, organizationId, "organization.update");
    const input = updateOrganizationSchema.parse(rawInput);
    const { data, error } = await repo.update(ctx.db, access.organizationId, {
      name: input.name,
      industry: input.industry,
      default_currency: input.defaultCurrency,
      country: input.country,
    });
    if (error) throw error;
    if (!data) throw new AppError("NOT_FOUND");
    const audit = await repo.audit(
      ctx.db,
      access.organizationId,
      "organization.updated",
      access.organizationId,
      {
        fields: Object.keys(input),
      },
    );
    if (audit.error) ctx.log.warn("audit.failed", { action: "organization.updated" });
    return this.get(ctx, access.organizationId);
  },
};
