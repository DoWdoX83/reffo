import { preflight } from "@/security/cors";

export { listPartners as GET, createPartner as POST } from "@/modules/partners/partners.controller";
export const OPTIONS = preflight;
