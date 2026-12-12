import { preflight } from "@/security/cors";

export { companyContractChallenge as POST } from "@/modules/contracts/contracts.controller";
export const OPTIONS = preflight;
