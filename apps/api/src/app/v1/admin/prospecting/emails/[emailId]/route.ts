import { preflight } from "@/security/cors";

export { getOutreachEmail as GET, updateOutreachEmail as PATCH } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
