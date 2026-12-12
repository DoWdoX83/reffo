import { preflight } from "@/security/cors";

export {
  updateCommissionRule as PATCH,
  archiveCommissionRule as DELETE,
} from "@/modules/commission-rules/commission-rules.controller";
export const OPTIONS = preflight;
