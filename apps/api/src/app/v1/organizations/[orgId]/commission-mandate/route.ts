import { preflight } from "@/security/cors";

export {
  getCommissionMandate as GET,
  startCommissionMandate as POST,
} from "@/modules/commission-collections/commission-collections.controller";
export const OPTIONS = preflight;
