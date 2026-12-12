import { preflight } from "@/security/cors";

export { getCommissionStatement as GET } from "@/modules/commission-payments/commission-payments.controller";
export const OPTIONS = preflight;
