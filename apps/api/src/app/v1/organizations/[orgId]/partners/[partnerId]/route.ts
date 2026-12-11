import { preflight } from "@/security/cors";

export { getPartner as GET } from "@/modules/partners/partners.controller";
export const OPTIONS = preflight;
