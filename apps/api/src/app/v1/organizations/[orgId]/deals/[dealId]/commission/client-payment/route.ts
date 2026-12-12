import { preflight } from "@/security/cors";

export {
  markClientPaid as PUT,
  unmarkClientPaid as DELETE,
} from "@/modules/deal-commissions/deal-commissions.controller";
export const OPTIONS = preflight;
