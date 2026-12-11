import "server-only";
import { updateProfileSchema } from "@reffo/validation";
import { authed } from "@/lib/http/route";
import { ok } from "@/lib/http/response";
import { meService } from "./me.service";

export const getMe = authed(async (ctx) => ok(await meService.get(ctx)));

export const updateMe = authed(async (ctx) =>
  ok(await meService.update(ctx, await ctx.body(updateProfileSchema))),
);
