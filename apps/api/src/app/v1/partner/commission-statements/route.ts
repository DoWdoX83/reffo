import { preflight } from "@/security/cors";

export { listPartnerCommissionStatements as GET } from "@/modules/commission-payments/commission-payments.controller";
export const OPTIONS = preflight;
