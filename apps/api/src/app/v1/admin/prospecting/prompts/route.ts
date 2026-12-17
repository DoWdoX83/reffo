import { preflight } from "@/security/cors";

export { saveProspectingPrompt as POST } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
