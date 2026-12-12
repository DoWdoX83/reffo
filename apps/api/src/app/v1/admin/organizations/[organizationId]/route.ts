import { preflight } from "@/security/cors";

export { getAdminOrganization as GET } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
