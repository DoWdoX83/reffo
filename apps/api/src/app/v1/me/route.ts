import { preflight } from "@/security/cors";

export { getMe as GET, updateMe as PATCH } from "@/modules/me/me.controller";
export const OPTIONS = preflight;
