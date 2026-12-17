import { preflight } from "@/security/cors";

export { getProspectingOverview as GET } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
