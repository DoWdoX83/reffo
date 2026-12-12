import { preflight } from "@/security/cors";

export { createPartnerInvitation as POST } from "@/modules/invitations/invitations.controller";
export const OPTIONS = preflight;
