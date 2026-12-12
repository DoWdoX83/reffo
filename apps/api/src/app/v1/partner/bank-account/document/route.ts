import { preflight } from "@/security/cors";

export { getOwnBankDocument as GET } from "@/modules/bank-accounts/bank-accounts.controller";
export const OPTIONS = preflight;
