import { preflight } from "@/security/cors";

export { syncCommissionMandate as POST } from "@/modules/commission-collections/commission-collections.controller";
export const OPTIONS = preflight;
