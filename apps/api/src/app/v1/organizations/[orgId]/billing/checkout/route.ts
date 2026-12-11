import { preflight } from "@/security/cors";

export { createCheckout as POST } from "@/modules/billing/billing.controller";
export const OPTIONS = preflight;
