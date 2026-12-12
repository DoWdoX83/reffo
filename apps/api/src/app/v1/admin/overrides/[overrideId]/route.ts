import { preflight } from "@/security/cors";

export { revokeAdminOverride as DELETE } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
