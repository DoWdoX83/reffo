import { preflight } from "@/security/cors";

export { syncBilling as POST } from "@/modules/billing/billing.controller";
export const OPTIONS = preflight;
