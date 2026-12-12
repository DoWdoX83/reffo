import { preflight } from "@/security/cors";

export { getPartnerBankDocument as GET } from "@/modules/bank-accounts/bank-accounts.controller";
export const OPTIONS = preflight;
