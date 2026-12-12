import "server-only";
import type Stripe from "stripe";
import { checkoutSchema } from "@reffo/validation";
import { env } from "@/config/env";
import { stripe } from "@/integrations/stripe";
import { authed } from "@/lib/http/route";
import { noContent, ok } from "@/lib/http/response";
import { createLogger } from "@/lib/logger";
import { billingService } from "./billing.service";

const MAX_WEBHOOK_BYTES = 1_000_000;

export const createCheckout = authed(
  async (ctx) =>
    ok(await billingService.checkout(ctx, ctx.params.orgId ?? "", await ctx.body(checkoutSchema))),
  { rateLimit: "sensitive" },
);

export const createPortal = authed(
  async (ctx) => ok(await billingService.portal(ctx, ctx.params.orgId ?? "")),
  { rateLimit: "sensitive" },
);

export const getBillingHistory = authed(async (ctx) =>
  ok(await billingService.history(ctx, ctx.params.orgId ?? "")),
);

export const syncBilling = authed(async (ctx) => {
  await billingService.sync(ctx, ctx.params.orgId ?? "");
  return noContent();
});

const plain = (status: number, body: string) =>
  new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

/**
 * Stripe webhook. Outside the generic router on purpose: the signature is computed over
 * the raw body, and Stripe's delivery bursts must not hit the per-IP public rate limit.
 * Any non-2xx answer makes Stripe retry with backoff.
 */
export async function stripeWebhook(request: Request): Promise<Response> {
  const log = createLogger({ requestId: crypto.randomUUID(), path: "/v1/billing/webhooks/stripe" });
  // The platform endpoint and the Connect endpoint (connected accounts) sign differently.
  const secrets = [env().STRIPE_WEBHOOK_SECRET, env().STRIPE_CONNECT_WEBHOOK_SECRET].filter(
    (s): s is string => Boolean(s),
  );
  if (!secrets.length || !env().STRIPE_SECRET_KEY) {
    log.error("stripe.webhook.not_configured");
    return plain(503, "not configured");
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) return plain(400, "missing signature");
  const payload = await request.text();
  if (payload.length > MAX_WEBHOOK_BYTES) return plain(413, "payload too large");

  let event: Stripe.Event | undefined;
  for (const secret of secrets) {
    try {
      event = await stripe().webhooks.constructEventAsync(payload, signature, secret);
      break;
    } catch {
      // Try the next endpoint secret.
    }
  }
  if (!event) {
    log.warn("stripe.webhook.invalid_signature");
    return plain(400, "invalid signature");
  }

  try {
    await billingService.handleEvent(event, log.child({ eventType: event.type }));
    return plain(200, "ok");
  } catch (error) {
    log.error("stripe.webhook.failed", {
      type: event.type,
      cause: String((error as Error)?.message ?? error).slice(0, 300),
    });
    return plain(500, "processing failed");
  }
}
