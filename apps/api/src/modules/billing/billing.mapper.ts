import type Stripe from "stripe";
import type { Database } from "@reffo/database";
import type { BillingInvoice, BillingInvoiceStatus, CurrencyCode } from "@reffo/types";

type SubscriptionStatus = Database["public"]["Enums"]["subscription_status"];

const STATUSES: readonly SubscriptionStatus[] = [
  "trialing",
  "active",
  "past_due",
  "unpaid",
  "canceled",
  "incomplete",
  "incomplete_expired",
  "paused",
];

const ENDED: readonly Stripe.Subscription.Status[] = ["canceled", "incomplete_expired"];

const iso = (seconds: number | null | undefined) =>
  seconds ? new Date(seconds * 1000).toISOString() : null;

export const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : (value?.id ?? null);

/**
 * The subscription that represents the organization: the most recent one still alive,
 * otherwise the most recent ended one.
 */
export function pickSubscription(subscriptions: Stripe.Subscription[]) {
  const newest = [...subscriptions].sort((a, b) => b.created - a.created);
  return newest.find((s) => !ENDED.includes(s.status)) ?? newest[0] ?? null;
}

export function toInvoice(invoice: Stripe.Invoice): BillingInvoice {
  const currency = invoice.currency.toUpperCase();
  return {
    id: invoice.id ?? "",
    number: invoice.number,
    status: (invoice.status ?? "open") as BillingInvoiceStatus,
    totalMinor: invoice.total,
    currency: (currency === "CHF" ? "CHF" : "EUR") as CurrencyCode,
    createdAt: new Date(invoice.created * 1000).toISOString(),
    periodStart: iso(invoice.lines.data[0]?.period.start),
    periodEnd: iso(invoice.lines.data[0]?.period.end),
    hostedUrl: invoice.hosted_invoice_url ?? null,
    pdfUrl: invoice.invoice_pdf ?? null,
  };
}

/** Columns of public.subscriptions derived from a Stripe subscription. */
export function toSubscriptionColumns(subscription: Stripe.Subscription) {
  if (!STATUSES.includes(subscription.status as SubscriptionStatus)) {
    throw new Error(`Unknown Stripe subscription status: ${subscription.status}`);
  }
  const item = subscription.items.data[0];
  const interval = item?.price.recurring?.interval;
  const billingInterval: "month" | "year" | null =
    interval === "month" ? "month" : interval === "year" ? "year" : null;
  return {
    status: subscription.status as SubscriptionStatus,
    billing_interval: billingInterval,
    stripe_subscription_id: subscription.id,
    current_period_start: iso(item?.current_period_start),
    current_period_end: iso(item?.current_period_end),
    cancel_at_period_end: subscription.cancel_at_period_end || subscription.cancel_at !== null,
    canceled_at: iso(subscription.canceled_at),
    trial_ends_at: iso(subscription.trial_end),
  };
}
