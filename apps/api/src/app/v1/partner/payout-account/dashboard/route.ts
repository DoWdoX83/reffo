import { preflight } from "@/security/cors";

export { openPayoutDashboard as POST } from "@/modules/payouts/payouts.controller";
export const OPTIONS = preflight;
