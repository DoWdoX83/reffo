import { preflight } from "@/security/cors";

export { getAdminOverview as GET } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
