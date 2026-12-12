import { preflight } from "@/security/cors";

export { previewInvitation as GET } from "@/modules/invitations/invitations.controller";
export const OPTIONS = preflight;
