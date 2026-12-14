import { preflight } from "@/security/cors";

export { listCrmDeliveries as GET } from "@/modules/crm-integrations/crm-integrations.controller";
export const OPTIONS = preflight;
