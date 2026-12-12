import { preflight } from "@/security/cors";

export { setAdminFreeTier as PUT } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
