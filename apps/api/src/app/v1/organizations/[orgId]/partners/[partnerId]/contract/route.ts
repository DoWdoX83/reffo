import { preflight } from "@/security/cors";

export {
  getPartnerContract as GET,
  createPartnerContract as POST,
} from "@/modules/contracts/contracts.controller";
export const OPTIONS = preflight;
