import { preflight } from "@/security/cors";

export { transitionProspectingCampaign as POST } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
