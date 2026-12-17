import { preflight } from "@/security/cors";

export { decideOutreachEmail as POST } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
