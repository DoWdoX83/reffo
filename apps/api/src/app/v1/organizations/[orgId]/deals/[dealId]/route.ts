import { preflight } from "@/security/cors";

export { getDeal as GET } from "@/modules/deals/deals.controller";
export const OPTIONS = preflight;
