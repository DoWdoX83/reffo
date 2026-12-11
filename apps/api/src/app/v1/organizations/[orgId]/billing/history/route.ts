import { preflight } from "@/security/cors";

export { getBillingHistory as GET } from "@/modules/billing/billing.controller";
export const OPTIONS = preflight;
