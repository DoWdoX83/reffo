import { preflight } from "@/security/cors";

export {
  listCommissionRules as GET,
  createCommissionRule as POST,
} from "@/modules/commission-rules/commission-rules.controller";
export const OPTIONS = preflight;
