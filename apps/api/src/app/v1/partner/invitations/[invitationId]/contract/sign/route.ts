import { preflight } from "@/security/cors";

export { partnerSignContract as POST } from "@/modules/contracts/contracts.controller";
export const OPTIONS = preflight;
