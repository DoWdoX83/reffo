import { preflight } from "@/security/cors";

export { acceptPendingInvitation as POST } from "@/modules/partner-portal/partner-portal.controller";
export const OPTIONS = preflight;
