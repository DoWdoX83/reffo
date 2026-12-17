import { preflight } from "@/security/cors";

export { reviewProspect as POST } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
