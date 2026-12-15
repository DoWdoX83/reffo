import { preflight } from "@/security/cors";

export { revokeMemberInvitation as DELETE } from "@/modules/members/members.controller";
export const OPTIONS = preflight;
