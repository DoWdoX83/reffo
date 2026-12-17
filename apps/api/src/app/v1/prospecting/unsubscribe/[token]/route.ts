import { preflight } from "@/security/cors";

export { showUnsubscribe as GET, confirmUnsubscribe as POST } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
