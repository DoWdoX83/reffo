import { preflight } from "@/security/cors";

export { getRelationshipContract as GET } from "@/modules/contracts/contracts.controller";
export const OPTIONS = preflight;
