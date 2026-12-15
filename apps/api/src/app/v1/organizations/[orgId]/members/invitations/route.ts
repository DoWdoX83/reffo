import { preflight } from "@/security/cors";

export { inviteMember as POST } from "@/modules/members/members.controller";
export const OPTIONS = preflight;
