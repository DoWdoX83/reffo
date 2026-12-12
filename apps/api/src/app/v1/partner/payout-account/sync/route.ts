import { preflight } from "@/security/cors";

export { syncPayoutAccount as POST } from "@/modules/payouts/payouts.controller";
export const OPTIONS = preflight;
