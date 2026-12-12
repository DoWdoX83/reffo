import { preflight } from "@/security/cors";

export { acceptInvitation as POST } from "@/modules/invitations/invitations.controller";
export const OPTIONS = preflight;
