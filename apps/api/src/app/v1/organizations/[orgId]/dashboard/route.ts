import { preflight } from "@/security/cors";

export { getDashboard as GET } from "@/modules/organizations/organizations.controller";
export const OPTIONS = preflight;
