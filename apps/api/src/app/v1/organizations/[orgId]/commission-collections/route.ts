import { preflight } from "@/security/cors";

export { listCommissionCollections as GET } from "@/modules/commission-collections/commission-collections.controller";
export const OPTIONS = preflight;
