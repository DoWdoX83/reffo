import { preflight } from "@/security/cors";

export { getTeam as GET } from "@/modules/members/members.controller";
export const OPTIONS = preflight;
