import "server-only";
import { authed, publicRoute } from "@/lib/http/route";
import { created, ok } from "@/lib/http/response";
import { invitationsService } from "./invitations.service";

export const createPartnerInvitation = authed(
  async (ctx) =>
    created(
      await invitationsService.sendPartnerInvitation(
        ctx,
        ctx.params.orgId ?? "",
        ctx.params.partnerId ?? "",
      ),
    ),
  { rateLimit: "sensitive" },
);

export const previewInvitation = publicRoute(
  async (ctx) => ok(await invitationsService.preview(ctx.params.token ?? "", ctx.user)),
  { rateLimit: "public" },
);

export const acceptInvitation = authed(
  async (ctx) => ok(await invitationsService.accept(ctx, ctx.params.token ?? "")),
  { rateLimit: "sensitive" },
);
