import "server-only";
import type Stripe from "stripe";
import type { BillingHistory, BillingRedirect } from "@reffo/types";
import type { CheckoutInput } from "@reffo/validation";
import { env } from "@/config/env";
import { AppError } from "@/errors/app-error";
import { isStripeError, stripe } from "@/integrations/stripe";
import type { AuthedContext } from "@/lib/http/route";
import type { Logger } from "@/lib/logger";
import { commissionCollectionsService } from "@/modules/commission-collections/commission-collections.service";
import { requirePermission } from "@/modules/organizations/organizations.policy";
import { payoutsService } from "@/modules/payouts/payouts.service";
import { idOf, pickSubscription, toInvoice, toSubscriptionColumns } from "./billing.mapper";
import { billingRepository as repo } from "./billing.repository";

const PRICE_ID = /^price_[A-Za-z0-9]+$/;
/** A subscription in one of these states must be managed from the portal, not re-bought. */
const LIVE = new Set(["trialing", "active", "past_due", "unpaid", "paused", "incomplete"]);
/** A subscription in one of these states takes over from a complimentary license. */
const PAID = new Set(["trialing", "active", "past_due"]);

const HANDLED_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed",
]);

function billingPage(organizationId: string) {
  return `${env().NEXT_PUBLIC_COMPANY_APP_URL}/o/${organizationId}/billing`;
}

async function callStripe<T>(log: Logger, operation: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!isStripeError(error)) throw error;
    log.error("stripe.failed", { operation, type: error.type, code: error.code });
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "Le service de paiement est momentanément indisponible.",
    );
  }
}

async function loadSubscription(organizationId: string) {
  const { data, error } = await repo.subscription(organizationId);
  if (error) throw error;
  if (!data)
    throw new AppError("INVALID_STATE", "Aucun abonnement n'est associé à cette organisation.");
  return data;
}

/** Re-reads the customer's subscriptions from Stripe and stores the relevant one. */
async function syncCustomer(customerId: string, observedAt: Date, log: Logger) {
  const owner = await repo.subscriptionByCustomer(customerId);
  if (owner.error) throw owner.error;
  if (!owner.data) {
    log.warn("billing.unknown_customer");
    return "ignored" as const;
  }
  const organizationId = owner.data.organization_id;
  const list = await stripe().subscriptions.list({
    customer: customerId,
    status: "all",
    limit: 20,
  });
  const subscription = pickSubscription(list.data);
  if (!subscription) return "ignored" as const;

  const metadataOrg = subscription.metadata?.organization_id;
  if (metadataOrg && metadataOrg !== organizationId) {
    log.error("billing.organization_mismatch", { organizationId });
    return "ignored" as const;
  }

  const priceId = subscription.items.data[0]?.price.id;
  let planId: string | undefined;
  if (priceId && PRICE_ID.test(priceId)) {
    const plan = await repo.planByPrice(priceId);
    if (plan.error) throw plan.error;
    planId = plan.data?.id;
  }
  if (!planId) log.warn("billing.unknown_price", { organizationId });

  const columns = toSubscriptionColumns(subscription);
  // An unpaid checkout (3-D Secure pending, abandoned or declined) must not end the free
  // tier: it only takes over once Stripe reports a paid state.
  if (!PAID.has(columns.status)) {
    const current = await repo.subscription(organizationId);
    if (current.error) throw current.error;
    const freeTier =
      current.data?.status === "trialing" &&
      !current.data.stripe_subscription_id &&
      !!current.data.trial_ends_at &&
      new Date(current.data.trial_ends_at) > new Date();
    if (freeTier) {
      log.info("billing.free_tier_kept", { organizationId, status: columns.status });
      return "processed" as const;
    }
  }
  const { data, error } = await repo.applySubscription(
    organizationId,
    planId ? { ...columns, plan_id: planId } : columns,
    observedAt,
  );
  if (error) throw error;
  log.info("billing.synced", {
    organizationId,
    status: columns.status,
    applied: (data?.length ?? 0) > 0,
  });

  if (PAID.has(columns.status)) {
    const revoked = await repo.revokeComplimentaryLicenses(
      organizationId,
      new Date(subscription.created * 1000),
    );
    if (revoked.error) throw revoked.error;
    if (revoked.data?.length) {
      log.info("billing.license_replaced", { organizationId, count: revoked.data.length });
    }
  }
  return "processed" as const;
}

export const billingService = {
  /** Starts a Stripe Checkout session paid by SEPA Direct Debit. */
  async checkout(
    ctx: AuthedContext,
    organizationId: string,
    input: CheckoutInput,
  ): Promise<BillingRedirect> {
    const access = await requirePermission(ctx, organizationId, "billing.manage");
    if (access.entitlements.access === "suspended") throw new AppError("ORGANIZATION_SUSPENDED");
    const orgId = access.organizationId;

    const plan = await repo.activePlan();
    if (plan.error) throw plan.error;
    const price =
      input.interval === "year"
        ? plan.data?.stripe_price_yearly_id
        : plan.data?.stripe_price_monthly_id;
    const taxRate = plan.data?.stripe_tax_rate_id;
    const paymentMethods = plan.data?.stripe_payment_method_configuration_id;
    if (!price || !taxRate || !paymentMethods) {
      throw new AppError("SERVICE_UNAVAILABLE", "Le paiement en ligne n'est pas configuré.");
    }

    const current = await loadSubscription(orgId);
    if (current.stripe_subscription_id && LIVE.has(current.status)) {
      throw new AppError(
        "INVALID_STATE",
        "Un abonnement est déjà en place. Modifiez-le depuis la gestion de l'abonnement.",
      );
    }

    let customerId = current.stripe_customer_id;
    if (!customerId) {
      const organization = await ctx.db
        .from("organizations")
        .select("name")
        .eq("id", orgId)
        .single();
      if (organization.error) throw organization.error;
      const customer = await callStripe(ctx.log, "customers.create", () =>
        stripe().customers.create(
          {
            name: organization.data.name,
            email: ctx.user.email ?? undefined,
            preferred_locales: ["fr"],
            metadata: { organization_id: orgId },
          },
          { idempotencyKey: `reffo-customer-${orgId}` },
        ),
      );
      const attached = await repo.attachCustomer(orgId, customer.id);
      if (attached.error) throw attached.error;
      customerId =
        attached.data?.stripe_customer_id ?? (await loadSubscription(orgId)).stripe_customer_id;
      if (!customerId) throw new AppError("INTERNAL_ERROR");
    }

    // Subscribing during the free tier replaces it: billing starts now and the paid
    // subscription unlocks everything at once (payments via reffo included).
    const page =
      input.returnTo === "commissions"
        ? `${env().NEXT_PUBLIC_COMPANY_APP_URL}/o/${orgId}/commissions`
        : billingPage(orgId);
    const session = await callStripe(ctx.log, "checkout.sessions.create", () =>
      stripe().checkout.sessions.create({
        mode: "subscription",
        customer: customerId,
        client_reference_id: orgId,
        payment_method_configuration: paymentMethods,
        line_items: [{ price, quantity: 1, tax_rates: [taxRate] }],
        billing_address_collection: "required",
        tax_id_collection: { enabled: true },
        customer_update: { address: "auto", name: "auto" },
        locale: "fr",
        metadata: { organization_id: orgId },
        subscription_data: { metadata: { organization_id: orgId } },
        success_url: `${page}?checkout=success`,
        cancel_url: `${page}?checkout=canceled`,
      }),
    );
    if (!session.url) throw new AppError("SERVICE_UNAVAILABLE");
    ctx.log.info("billing.checkout_started", { organizationId: orgId, interval: input.interval });
    return { url: session.url };
  },

  /** Opens the Stripe customer portal (payment method, invoices, cancellation). */
  async portal(ctx: AuthedContext, organizationId: string): Promise<BillingRedirect> {
    const access = await requirePermission(ctx, organizationId, "billing.manage");
    const current = await loadSubscription(access.organizationId);
    if (!current.stripe_customer_id) {
      throw new AppError("INVALID_STATE", "Aucun moyen de paiement n'est encore enregistré.");
    }
    const session = await callStripe(ctx.log, "billingPortal.sessions.create", () =>
      stripe().billingPortal.sessions.create({
        customer: current.stripe_customer_id!,
        return_url: billingPage(access.organizationId),
        locale: "fr",
      }),
    );
    return { url: session.url };
  },

  /** Subscription start date and the customer's invoices, read live from Stripe. */
  async history(ctx: AuthedContext, organizationId: string): Promise<BillingHistory> {
    const access = await requirePermission(ctx, organizationId, "billing.read");
    const current = await loadSubscription(access.organizationId);
    if (!current.stripe_customer_id) return { subscribedSince: null, invoices: [] };
    const customerId = current.stripe_customer_id;
    const subscriptionId = current.stripe_subscription_id;

    const [subscription, invoices] = await Promise.all([
      subscriptionId
        ? callStripe(ctx.log, "subscriptions.retrieve", () =>
            stripe().subscriptions.retrieve(subscriptionId),
          )
        : null,
      callStripe(ctx.log, "invoices.list", () =>
        stripe().invoices.list({ customer: customerId, limit: 48 }),
      ),
    ]);

    return {
      subscribedSince: subscription ? new Date(subscription.start_date * 1000).toISOString() : null,
      invoices: invoices.data.filter((i) => i.status !== "draft").map(toInvoice),
    };
  },

  /** Pulls the current Stripe state (used on return from Checkout, before the webhook lands). */
  async sync(ctx: AuthedContext, organizationId: string): Promise<void> {
    const access = await requirePermission(ctx, organizationId, "billing.read");
    const current = await loadSubscription(access.organizationId);
    if (!current.stripe_customer_id) return;
    const customerId = current.stripe_customer_id;
    await callStripe(ctx.log, "subscriptions.list", () =>
      syncCustomer(customerId, new Date(), ctx.log),
    );
  },

  /** Processes a verified Stripe event once (deduplicated through webhook_events). */
  async handleEvent(event: Stripe.Event, log: Logger): Promise<void> {
    const inserted = await repo.recordEvent(
      event.id,
      event.type,
      JSON.parse(JSON.stringify(event)),
    );
    let record = inserted.data;
    if (inserted.error) {
      if (inserted.error.code !== "23505") throw inserted.error;
      const existing = await repo.eventById(event.id);
      if (existing.error) throw existing.error;
      record = existing.data;
    }
    if (!record) throw new Error("webhook event not recorded");
    if (record.status === "processed" || record.status === "ignored") {
      log.info("stripe.webhook.duplicate", { type: event.type });
      return;
    }

    const attempts = record.attempts + 1;
    try {
      let outcome: "processed" | "ignored" = "ignored";
      const commissions =
        event.type === "checkout.session.completed"
          ? await commissionCollectionsService.handleCheckoutSession(
              event.data.object as Stripe.Checkout.Session,
              log,
            )
          : event.type.startsWith("payment_intent.")
            ? await commissionCollectionsService.handlePaymentIntent(event, log)
            : null;
      if (commissions) {
        outcome = commissions;
      } else if (event.type === "account.updated") {
        outcome = await payoutsService.applyAccountEvent(event.data.object as Stripe.Account);
      } else if (HANDLED_EVENTS.has(event.type)) {
        const customerId = idOf(
          (event.data.object as { customer?: string | { id: string } | null }).customer,
        );
        if (customerId)
          outcome = await syncCustomer(customerId, new Date(event.created * 1000), log);
      }
      const done = await repo.finishEvent(record.id, attempts, outcome);
      if (done.error) throw done.error;
      log.info("stripe.webhook.handled", { type: event.type, outcome });
    } catch (error) {
      const message = isStripeError(error)
        ? `stripe:${error.type}:${error.code ?? ""}`
        : String((error as Error)?.message ?? error).slice(0, 500);
      await repo.finishEvent(record.id, attempts, "failed", message);
      throw error;
    }
  },
};
