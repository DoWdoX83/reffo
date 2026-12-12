import { preflight } from "@/security/cors";

export { updateAdminFeeSchedule as PUT } from "@/modules/admin/admin.controller";
export const OPTIONS = preflight;
