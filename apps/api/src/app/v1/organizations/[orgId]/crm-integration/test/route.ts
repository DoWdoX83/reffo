import { preflight } from "@/security/cors";

export const runtime = "nodejs";

export { testCrmIntegration as POST } from "@/modules/crm-integrations/crm-integrations.controller";
export const OPTIONS = preflight;
