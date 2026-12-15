import { preflight } from "@/security/cors";

export { removeMember as DELETE } from "@/modules/members/members.controller";
export const OPTIONS = preflight;
