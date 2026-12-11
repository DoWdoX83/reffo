import { preflight } from "@/security/cors";

export { createPortal as POST } from "@/modules/billing/billing.controller";
export const OPTIONS = preflight;
