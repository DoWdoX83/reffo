import { preflight } from "@/security/cors";

export { companySignContract as POST } from "@/modules/contracts/contracts.controller";
export const OPTIONS = preflight;
