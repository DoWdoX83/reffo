import { preflight } from "@/security/cors";

export { resetProspectingPrompt as POST } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
