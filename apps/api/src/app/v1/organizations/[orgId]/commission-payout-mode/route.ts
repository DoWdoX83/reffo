import { preflight } from "@/security/cors";

export { setCommissionPayoutMode as PUT } from "@/modules/commission-payments/commission-payments.controller";
export const OPTIONS = preflight;
