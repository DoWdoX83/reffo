import { preflight } from "@/security/cors";

export { getHealth as GET } from "@/modules/health/health.controller";
export const OPTIONS = preflight;
