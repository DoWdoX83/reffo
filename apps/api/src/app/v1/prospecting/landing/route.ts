import { preflight } from "@/security/cors";

export { recordOutreachLanding as POST } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
