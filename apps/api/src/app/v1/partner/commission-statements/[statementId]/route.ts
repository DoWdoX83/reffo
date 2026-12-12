import { preflight } from "@/security/cors";

export { getPartnerCommissionStatement as GET } from "@/modules/commission-payments/commission-payments.controller";
export const OPTIONS = preflight;
