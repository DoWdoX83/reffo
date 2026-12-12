import { preflight } from "@/security/cors";

export {
  listPartnerDeals as GET,
  submitPartnerDeal as POST,
} from "@/modules/partner-portal/partner-portal.controller";
export const OPTIONS = preflight;
