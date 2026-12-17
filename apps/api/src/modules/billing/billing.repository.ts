import "server-only";
import { createServiceClient, type DbClient, type Json } from "@reffo/database";
import { databaseConfig } from "@/config/env";
import type { toSubscriptionColumns } from "./billing.mapper";

/**
 * Billing writes go through the service role: subscriptions, Stripe identifiers and
 * webhook events are never writable by users. Callers must authorize beforehand.
 */
let client: DbClient | undefined;
const service = () => (client ??= createServiceClient(databaseConfig()));

export const billingRepository = {
  activePlan() {
    return service()
      .from("plans")
      .select(
        "id, stripe_price_monthly_id, stripe_price_yearly_id, stripe_tax_rate_id, stripe_payment_method_configuration_id",
      )
      .eq("is_active", true)
      .eq("is_public", true)
      .order("position")
      .order("id")
      .limit(1)
      .maybeSingle();
  },

  planByPrice(priceId: string) {
    return service()
      .from("plans")
      .select("id")
      .or(`stripe_price_monthly_id.eq.${priceId},stripe_price_yearly_id.eq.${priceId}`)
      .limit(1)
      .maybeSingle();
  },

  subscription(organizationId: string) {
    return service()
      .from("subscriptions")
      .select("organization_id, status, stripe_customer_id, stripe_subscription_id, trial_ends_at")
      .eq("organization_id", organizationId)
      .maybeSingle();
  },

  subscriptionByCustomer(customerId: string) {
    return service()
      .from("subscriptions")
      .select("organization_id")
      .eq("stripe_customer_id", customerId)
      .maybeSingle();
  },

  /** Attaches the customer only if none is set yet, so concurrent checkouts keep the first. */
  attachCustomer(organizationId: string, customerId: string) {
    return service()
      .from("subscriptions")
      .update({ stripe_customer_id: customerId })
      .eq("organization_id", organizationId)
      .is("stripe_customer_id", null)
      .select("stripe_customer_id")
      .maybeSingle();
  },

  /** Applies Stripe state unless a newer Stripe state was already recorded. */
  applySubscription(
    organizationId: string,
    columns: ReturnType<typeof toSubscriptionColumns> & { plan_id?: string },
    observedAt: Date,
  ) {
    const at = observedAt.toISOString();
    return service()
      .from("subscriptions")
      .update({ ...columns, stripe_event_created_at: at, grace_period_ends_at: null })
      .eq("organization_id", organizationId)
      .or(`stripe_event_created_at.is.null,stripe_event_created_at.lte.${at}`)
      .select("organization_id");
  },

  /**
   * A paid subscription replaces the complimentary licenses granted before it started
   * (a license granted later by an admin, on top of the subscription, is kept).
   */
  revokeComplimentaryLicenses(organizationId: string, subscribedAt: Date) {
    return service()
      .from("subscription_overrides")
      .update({ revoked_at: new Date().toISOString() })
      .eq("organization_id", organizationId)
      .eq("kind", "complimentary_license")
      .is("revoked_at", null)
      .gt("ends_at", new Date().toISOString())
      .lt("created_at", subscribedAt.toISOString())
      .select("id");
  },

  recordEvent(eventId: string, type: string, payload: Json) {
    return service()
      .from("webhook_events")
      .insert({ provider: "stripe", event_id: eventId, type, payload })
      .select("id, status, attempts")
      .single();
  },

  eventById(eventId: string) {
    return service()
      .from("webhook_events")
      .select("id, status, attempts")
      .eq("provider", "stripe")
      .eq("event_id", eventId)
      .single();
  },

  finishEvent(
    id: string,
    attempts: number,
    status: "processed" | "ignored" | "failed",
    lastError?: string,
  ) {
    return service()
      .from("webhook_events")
      .update({
        status,
        attempts,
        last_error: lastError ?? null,
        processed_at: status === "failed" ? null : new Date().toISOString(),
      })
      .eq("id", id);
  },
};
