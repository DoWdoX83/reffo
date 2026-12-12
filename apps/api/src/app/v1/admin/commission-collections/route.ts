import { preflight } from "@/security/cors";

export { listAdminCollections as GET } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
