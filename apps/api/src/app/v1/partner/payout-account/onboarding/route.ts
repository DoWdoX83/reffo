import { preflight } from "@/security/cors";

export { startPayoutOnboarding as POST } from "@/modules/payouts/payouts.controller";
export const OPTIONS = preflight;
