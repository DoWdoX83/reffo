import { preflight } from "@/security/cors";

export { listAdminUsers as GET } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
