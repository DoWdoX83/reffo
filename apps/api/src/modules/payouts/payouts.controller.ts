import "server-only";
import { uuidSchema } from "@reffo/validation";
import { z } from "zod";
import { authed } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { payoutsService } from "./payouts.service";

export const getPayoutAccount = authed(async (ctx) => ok(await payoutsService.get(ctx)));

export const syncPayoutAccount = authed(async (ctx) => ok(await payoutsService.sync(ctx)));

export const startPayoutOnboarding = authed(
  async (ctx) => {
    const { company } = ctx.query(z.object({ company: uuidSchema.optional() }));
    return ok(await payoutsService.onboarding(ctx, company));
  },
  {
    rateLimit: "sensitive",
  },
);

export const openPayoutDashboard = authed(async (ctx) => ok(await payoutsService.dashboard(ctx)), {
  rateLimit: "sensitive",
});
