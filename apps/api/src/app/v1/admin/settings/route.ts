import { preflight } from "@/security/cors";

export { getAdminSettings as GET } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
