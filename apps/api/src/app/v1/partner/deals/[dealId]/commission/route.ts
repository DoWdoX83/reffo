import { preflight } from "@/security/cors";

export { getPartnerDealCommission as GET } from "@/modules/deal-commissions/deal-commissions.controller";
export const OPTIONS = preflight;
