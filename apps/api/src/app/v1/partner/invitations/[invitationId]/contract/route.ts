import { preflight } from "@/security/cors";

export { getInvitationContract as GET } from "@/modules/contracts/contracts.controller";
export const OPTIONS = preflight;
