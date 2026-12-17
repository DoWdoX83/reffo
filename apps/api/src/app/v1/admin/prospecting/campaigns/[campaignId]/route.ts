import { preflight } from "@/security/cors";

export { getProspectingCampaign as GET, updateProspectingCampaign as PATCH } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
