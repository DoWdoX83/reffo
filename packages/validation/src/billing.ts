import { z } from "zod";

export const BILLING_INTERVALS = ["month", "year"] as const;

export const checkoutSchema = z.object({
  interval: z.enum(BILLING_INTERVALS),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
