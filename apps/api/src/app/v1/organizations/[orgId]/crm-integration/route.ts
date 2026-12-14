import { preflight } from "@/security/cors";

export const runtime = "nodejs";

export {
  getCrmIntegration as GET,
  saveCrmIntegration as PUT,
  deleteCrmIntegration as DELETE,
} from "@/modules/crm-integrations/crm-integrations.controller";
export const OPTIONS = preflight;
