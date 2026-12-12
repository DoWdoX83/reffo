import { preflight } from "@/security/cors";

export {
  getOwnBankAccount as GET,
  saveOwnBankAccount as PUT,
} from "@/modules/bank-accounts/bank-accounts.controller";
export const OPTIONS = preflight;
