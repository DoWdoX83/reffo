import { z } from "zod";

export const BILLING_INTERVALS = ["month", "year"] as const;

export const checkoutSchema = z.object({
  interval: z.enum(BILLING_INTERVALS),
  /** Page to come back to after Stripe Checkout. */
  returnTo: z.enum(["billing", "commissions"]).optional(),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
