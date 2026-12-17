import { preflight } from "@/security/cors";

export { testProspectingSmtp as POST } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
