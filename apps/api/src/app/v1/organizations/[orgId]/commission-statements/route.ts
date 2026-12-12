import { preflight } from "@/security/cors";

export {
  listCommissionStatements as GET,
  payCommissionStatement as POST,
} from "@/modules/commission-payments/commission-payments.controller";
export const OPTIONS = preflight;
