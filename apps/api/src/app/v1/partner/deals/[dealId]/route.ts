import { preflight } from "@/security/cors";

export { getPartnerDeal as GET } from "@/modules/partner-portal/partner-portal.controller";
export const OPTIONS = preflight;
