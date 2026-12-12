import { preflight } from "@/security/cors";

export { deletePartner as DELETE, getPartner as GET } from "@/modules/partners/partners.controller";
export const OPTIONS = preflight;
