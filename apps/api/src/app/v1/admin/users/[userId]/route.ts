import { preflight } from "@/security/cors";

export { getAdminUser as GET } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
