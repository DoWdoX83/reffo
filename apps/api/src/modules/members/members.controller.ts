import "server-only";
import { inviteMemberSchema } from "@reffo/validation";
import { authed } from "@/lib/http/route";
import { created, noContent, ok } from "@/lib/http/response";
import { invitationsService } from "@/modules/invitations/invitations.service";
import { membersService } from "./members.service";

export const getTeam = authed(async (ctx) =>
  ok(await membersService.team(ctx, ctx.params.orgId ?? "")),
);

export const removeMember = authed(async (ctx) => {
  await membersService.remove(ctx, ctx.params.orgId ?? "", ctx.params.memberId ?? "");
  return noContent();
});

export const inviteMember = authed(
  async (ctx) =>
    created(
      await invitationsService.sendMemberInvitation(
        ctx,
        ctx.params.orgId ?? "",
        await ctx.body(inviteMemberSchema),
      ),
    ),
  { rateLimit: "sensitive" },
);

export const revokeMemberInvitation = authed(async (ctx) => {
  await invitationsService.revokeMemberInvitation(
    ctx,
    ctx.params.orgId ?? "",
    ctx.params.invitationId ?? "",
  );
  return noContent();
});
