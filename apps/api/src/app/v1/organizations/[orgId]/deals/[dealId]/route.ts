import { preflight } from "@/security/cors";

export { getDeal as GET, updateDealProspect as PATCH } from "@/modules/deals/deals.controller";
export const OPTIONS = preflight;
