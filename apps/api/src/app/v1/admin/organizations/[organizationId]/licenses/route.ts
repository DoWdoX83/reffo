import { preflight } from "@/security/cors";

export { grantAdminLicense as POST } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
