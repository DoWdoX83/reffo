import { preflight } from "@/security/cors";

export { getPayoutAccount as GET } from "@/modules/payouts/payouts.controller";
export const OPTIONS = preflight;
