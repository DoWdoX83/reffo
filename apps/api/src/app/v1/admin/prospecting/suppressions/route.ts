import { preflight } from "@/security/cors";

export { addProspectingSuppression as POST } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
