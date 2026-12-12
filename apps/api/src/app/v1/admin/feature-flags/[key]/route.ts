import { preflight } from "@/security/cors";

export { setAdminFeatureFlag as PUT } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
