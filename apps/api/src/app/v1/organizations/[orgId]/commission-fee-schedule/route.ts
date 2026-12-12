import { preflight } from "@/security/cors";

export { getCommissionFeeSchedule as GET } from "@/modules/commission-payments/commission-payments.controller";
export const OPTIONS = preflight;
