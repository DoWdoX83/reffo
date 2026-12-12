import { preflight } from "@/security/cors";

export { partnerContractChallenge as POST } from "@/modules/contracts/contracts.controller";
export const OPTIONS = preflight;
