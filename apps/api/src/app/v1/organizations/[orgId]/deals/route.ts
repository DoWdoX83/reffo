import { preflight } from "@/security/cors";

export { listDeals as GET } from "@/modules/deals/deals.controller";
export const OPTIONS = preflight;
