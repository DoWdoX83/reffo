import { preflight } from "@/security/cors";

export { listPendingInvitations as GET } from "@/modules/partner-portal/partner-portal.controller";
export const OPTIONS = preflight;
