"use server";

import { serverApi } from "@reffo/auth/server";
import type { ApiSuccess, BillingRedirect } from "@reffo/types";
import { checkoutSchema, uuidSchema } from "@reffo/validation";
import { toActionError, type ActionResult } from "@/lib/action-result";

const STRIPE_HOSTS = new Set(["checkout.stripe.com", "billing.stripe.com"]);

function stripeUrl(url: string): ActionResult<{ url: string }> {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !STRIPE_HOSTS.has(parsed.hostname)) {
    return { ok: false, message: "Redirection de paiement inattendue." };
  }
  return { ok: true, data: { url: parsed.toString() } };
}

export async function startCheckoutAction(
  organizationId: string,
  input: unknown,
): Promise<ActionResult<{ url: string }>> {
  const id = uuidSchema.safeParse(organizationId);
  const parsed = checkoutSchema.safeParse(input);
  if (!id.success || !parsed.success) return { ok: false, message: "Choix invalide." };
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<BillingRedirect>>(
      `organizations/${id.data}/billing/checkout`,
      { body: parsed.data },
    );
    return stripeUrl(data.url);
  } catch (error) {
    return toActionError(error);
  }
}

export async function openPortalAction(
  organizationId: string,
): Promise<ActionResult<{ url: string }>> {
  const id = uuidSchema.safeParse(organizationId);
  if (!id.success) return { ok: false, message: "Organisation invalide." };
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<BillingRedirect>>(
      `organizations/${id.data}/billing/portal`,
    );
    return stripeUrl(data.url);
  } catch (error) {
    return toActionError(error);
  }
}
