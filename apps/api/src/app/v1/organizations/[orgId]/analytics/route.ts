import { preflight } from "@/security/cors";

export { getAnalytics as GET } from "@/modules/organizations/organizations.controller";
export const OPTIONS = preflight;
