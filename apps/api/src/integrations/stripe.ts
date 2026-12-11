import "server-only";
import Stripe from "stripe";
import { env } from "@/config/env";
import { AppError } from "@/errors/app-error";

let client: Stripe | undefined;

/** Stripe SDK client. Billing endpoints answer 503 while STRIPE_SECRET_KEY is not set. */
export function stripe(): Stripe {
  if (client) return client;
  const key = env().STRIPE_SECRET_KEY;
  if (!key) throw new AppError("SERVICE_UNAVAILABLE", "Le paiement en ligne n'est pas configuré.");
  client = new Stripe(key, { maxNetworkRetries: 2, appInfo: { name: "reffo-api" } });
  return client;
}

export function isStripeError(error: unknown): error is Stripe.errors.StripeError {
  return error instanceof Stripe.errors.StripeError;
}
