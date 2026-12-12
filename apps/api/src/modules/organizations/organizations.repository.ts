import "server-only";
import type { DbClient } from "@reffo/database";
import type { AnalyticsPeriod } from "@reffo/types";
import type { Json } from "@reffo/database/types";

const ORGANIZATION_COLUMNS =
  "id, name, slug, industry, default_currency, commission_payout_mode, commission_collection_day, commission_collection_day_next, commission_collection_day_next_from, country, status, onboarding_completed_at, created_at";

/** Data access only: no authorization decisions here (RLS + policies handle them). */
export const organizationsRepository = {
  listMemberships(db: DbClient, userId: string) {
    return db
      .from("organization_members")
      .select("role, organizations!inner(id, name, slug, status)")
      .eq("user_id", userId)
      .eq("status", "active")
      .order("created_at", { ascending: true });
  },

  findById(db: DbClient, organizationId: string) {
    return db
      .from("organizations")
      .select(ORGANIZATION_COLUMNS)
      .eq("id", organizationId)
      .maybeSingle();
  },

  findRole(db: DbClient, organizationId: string, userId: string) {
    return db
      .from("organization_members")
      .select("role")
      .eq("organization_id", organizationId)
      .eq("user_id", userId)
      .eq("status", "active")
      .maybeSingle();
  },

  permissions(db: DbClient, organizationId: string) {
    return db.rpc("get_my_permissions", { p_organization_id: organizationId });
  },

  subscription(db: DbClient, organizationId: string) {
    return db
      .from("subscriptions")
      .select(
        "status, billing_interval, current_period_end, cancel_at_period_end, created_at, plans(monthly_price_minor, yearly_price_minor, currency)",
      )
      .eq("organization_id", organizationId)
      .maybeSingle();
  },

  dashboard(db: DbClient, organizationId: string) {
    return db.rpc("get_organization_dashboard", { p_organization_id: organizationId });
  },

  analytics(db: DbClient, organizationId: string, period: AnalyticsPeriod) {
    return db.rpc("get_organization_analytics", {
      p_organization_id: organizationId,
      p_period: period,
    });
  },

  stats(db: DbClient, organizationId: string) {
    return db.rpc("get_organization_stats", { p_organization_id: organizationId });
  },

  entitlements(db: DbClient, organizationId: string) {
    return db.rpc("get_organization_entitlements", { p_organization_id: organizationId });
  },

  create(
    db: DbClient,
    input: { name: string; slug: string; industry?: string; currency: string; country?: string },
  ) {
    return db.rpc("create_organization", {
      p_name: input.name,
      p_slug: input.slug,
      p_industry: input.industry,
      p_currency: input.currency,
      p_country: input.country,
    });
  },

  update(
    db: DbClient,
    organizationId: string,
    patch: {
      name?: string;
      industry?: string | null;
      default_currency?: string;
      country?: string | null;
    },
  ) {
    return db
      .from("organizations")
      .update(patch)
      .eq("id", organizationId)
      .select(ORGANIZATION_COLUMNS)
      .maybeSingle();
  },

  audit(db: DbClient, organizationId: string, action: string, entityId: string, metadata: Json) {
    return db.rpc("record_audit_event", {
      p_organization_id: organizationId,
      p_action: action,
      p_entity_type: "organization",
      p_entity_id: entityId,
      p_metadata: metadata,
    });
  },
};
