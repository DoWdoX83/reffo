import { preflight } from "@/security/cors";

export { getOpenApi as GET } from "@/modules/openapi/openapi.controller";
export const OPTIONS = preflight;
