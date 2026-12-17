import { preflight } from "@/security/cors";

export { listProspects as GET } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
