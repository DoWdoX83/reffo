import { preflight } from "@/security/cors";

export { inviteAdminCompany as POST } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
