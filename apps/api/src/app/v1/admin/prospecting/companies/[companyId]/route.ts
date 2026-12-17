import { preflight } from "@/security/cors";

export { getProspect as GET, eraseProspect as DELETE } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
