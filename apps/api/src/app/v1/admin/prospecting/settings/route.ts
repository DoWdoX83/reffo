import { preflight } from "@/security/cors";

export { getProspectingSettings as GET, updateProspectingSettings as PUT } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
