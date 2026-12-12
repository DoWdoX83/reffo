import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createServiceClient, type DbClient } from "@reffo/database";
import type { InvitationPreview, PartnerInvitationLink } from "@reffo/types";
import { uuidSchema } from "@reffo/validation";
import { databaseConfig, env } from "@/config/env";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";
import type { AuthUser } from "@/security/authenticate";
import { requireWrite } from "@/modules/organizations/organizations.policy";

const TOKEN = /^[A-Za-z0-9_-]{32,128}$/;

let client: DbClient | undefined;
const service = () => (client ??= createServiceClient(databaseConfig()));

function parseToken(raw: string) {
  if (!TOKEN.test(raw)) throw new AppError("INVITATION_INVALID");
  return raw;
}

export const invitationsService = {
  /**
   * Creates (or replaces) the partner's pending invitation and returns a shareable link.
   * Only the hash is stored: the plain token exists in this response only.
   */
  async createPartnerLink(
    ctx: AuthedContext,
    organizationId: string,
    rawPartnerId: string,
  ): Promise<PartnerInvitationLink> {
    const access = await requireWrite(ctx, organizationId, "invitations.manage");
    const partnerId = uuidSchema.safeParse(rawPartnerId);
    if (!partnerId.success) throw new AppError("NOT_FOUND");

    const { data: partner, error } = await ctx.db
      .from("partners")
      .select("id, email, status, partner_members(revoked_at)")
      .eq("organization_id", access.organizationId)
      .eq("id", partnerId.data)
      .maybeSingle();
    if (error) throw error;
    if (!partner) throw new AppError("NOT_FOUND");
    if (!partner.email) {
      throw new AppError("INVALID_STATE", "Ajoutez d'abord une adresse e-mail à ce partenaire.");
    }
    if (partner.status === "archived") {
      throw new AppError("INVALID_STATE", "Ce partenaire est archivé.");
    }
    if (partner.partner_members.some((m) => m.revoked_at === null)) {
      throw new AppError("INVALID_STATE", "Ce partenaire a déjà accès à son espace.");
    }

    const { data: contract, error: contractError } = await ctx.db
      .from("partner_contracts")
      .select("id")
      .eq("partner_id", partner.id)
      .eq("status", "awaiting_partner")
      .maybeSingle();
    if (contractError) throw contractError;
    if (!contract) {
      throw new AppError(
        "INVALID_STATE",
        "Signez d'abord le contrat d'apporteur avant de générer l'invitation.",
      );
    }

    const { data: invitationId, error: inviteError } = await ctx.db.rpc("create_invitation", {
      p_organization_id: access.organizationId,
      p_kind: "partner",
      p_email: partner.email,
      p_partner_id: partner.id,
    });
    if (inviteError) throw inviteError;

    const token = randomBytes(32).toString("base64url");
    const hash = createHash("sha256").update(token).digest("hex");
    const { error: rotateError } = await service().rpc("rotate_invitation_token", {
      p_invitation_id: invitationId,
      p_token_hash: hash,
    });
    if (rotateError) throw rotateError;

    const { data: invitation, error: readError } = await ctx.db
      .from("invitations")
      .select("expires_at")
      .eq("id", invitationId)
      .single();
    if (readError) throw readError;

    return {
      url: new URL(`/invitations/${token}`, env().NEXT_PUBLIC_PARTNER_APP_URL).toString(),
      email: partner.email,
      expiresAt: invitation.expires_at,
    };
  },

  async preview(rawToken: string, user: AuthUser | null): Promise<InvitationPreview> {
    const token = parseToken(rawToken);
    const { data, error } = await service().rpc("invitation_preview", { p_token: token });
    if (error) throw error;
    if (!data) throw new AppError("INVITATION_INVALID");

    let forCurrentUser: boolean | null = null;
    let invitationId: string | null = null;
    if (user) {
      const { data: invitation, error: emailError } = await service()
        .from("invitations")
        .select("id, email")
        .eq("token_hash", createHash("sha256").update(token).digest("hex"))
        .maybeSingle();
      if (emailError) throw emailError;
      forCurrentUser =
        Boolean(user.email) && invitation?.email.toLowerCase() === user.email?.toLowerCase();
      if (forCurrentUser) invitationId = invitation?.id ?? null;
    }
    const row = data as {
      kind: InvitationPreview["kind"];
      status: InvitationPreview["status"];
      organization_name: string;
      partner_display_name: string | null;
      email_hint: string;
      expires_at: string;
    };
    return {
      kind: row.kind,
      status: row.status,
      organizationName: row.organization_name,
      partnerDisplayName: row.partner_display_name,
      emailHint: row.email_hint,
      expiresAt: row.expires_at,
      forCurrentUser,
      invitationId,
    };
  },

  async accept(ctx: AuthedContext, rawToken: string) {
    const { data, error } = await ctx.db.rpc("accept_invitation", {
      p_token: parseToken(rawToken),
    });
    if (error) throw error;
    const result = data as { organization_id: string; partner_id?: string | null };
    return { organizationId: result.organization_id, partnerId: result.partner_id ?? null };
  },
};
