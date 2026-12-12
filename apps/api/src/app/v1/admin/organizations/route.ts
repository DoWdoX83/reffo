import { preflight } from "@/security/cors";

export { listAdminOrganizations as GET } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
