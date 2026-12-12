import { preflight } from "@/security/cors";

export { setAdminOrganizationStatus as PUT } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
