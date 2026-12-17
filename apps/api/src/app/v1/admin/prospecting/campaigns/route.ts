import { preflight } from "@/security/cors";

export { listProspectingCampaigns as GET, createProspectingCampaign as POST } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
