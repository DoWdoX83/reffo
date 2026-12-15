import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createServiceClient, type DbClient } from "@reffo/database";
import type { InvitationPreview, MemberInvitationSent, PartnerInvitationSent } from "@reffo/types";
import { type InviteMemberInput, uuidSchema } from "@reffo/validation";
import { databaseConfig, env } from "@/config/env";
import { AppError } from "@/errors/app-error";
import { type Email, sendEmail } from "@/integrations/email";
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

/** Replaces the stored hash with a fresh token's: the clear token only goes in the e-mail. */
async function issueToken(invitationId: string) {
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  const { error } = await service().rpc("rotate_invitation_token", {
    p_invitation_id: invitationId,
    p_token_hash: hash,
  });
  if (error) throw error;
  return token;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Paris",
  });

function memberInvitationEmail(input: {
  to: string;
  inviterName: string;
  organizationName: string;
  url: string;
  expiresAt: string;
}): Email {
  const org = input.organizationName;
  const inviter = input.inviterName;
  return {
    to: input.to,
    subject: `${inviter} vous invite à rejoindre ${org} sur Reffo`,
    content: {
      preheader: `Rejoignez l'espace ${org} sur Reffo.`,
      title: `Rejoignez ${org} sur Reffo`,
      paragraphs: [
        "Bonjour,",
        `${inviter} vous invite à rejoindre l'espace ${org} sur Reffo, où l'entreprise gère ses apporteurs d'affaires : affaires transmises, commissions et paiements.`,
        "Vous aurez accès à tout l'espace, avec les mêmes droits que la personne qui vous invite. Créez votre compte ou connectez-vous avec cette adresse e-mail pour accepter l'invitation.",
      ],
      action: { label: `Rejoindre ${org}`, url: input.url },
      note: `Cette invitation est valable jusqu'au ${formatDate(input.expiresAt)}. Si vous ne connaissez pas ${org}, ignorez cet e-mail.`,
      reason: `Vous recevez cet e-mail car ${inviter} vous a invité à rejoindre ${org} sur Reffo.`,
    },
  };
}

function partnerInvitationEmail(input: {
  to: string;
  firstName: string | null;
  organizationName: string;
  url: string;
  expiresAt: string;
}): Email {
  const org = input.organizationName;
  const until = formatDate(input.expiresAt);
  return {
    to: input.to,
    subject: `${org} vous invite à devenir apporteur d'affaires`,
    content: {
      preheader: `Acceptez l'invitation de ${org} pour créer votre espace apporteur sur Reffo.`,
      title: `${org} vous invite à devenir apporteur d'affaires`,
      paragraphs: [
        input.firstName ? `Bonjour ${input.firstName},` : "Bonjour,",
        `${org} utilise Reffo pour suivre les affaires que lui recommandent ses apporteurs et leur verser leurs commissions.`,
        "Acceptez l'invitation pour créer votre espace : vous y relirez et signerez votre contrat d'apporteur, puis vous pourrez transmettre vos recommandations et suivre vos commissions.",
      ],
      action: { label: "Accepter l'invitation", url: input.url },
      note: `Cette invitation est valable jusqu'au ${until}. Si vous ne connaissez pas ${org}, ignorez cet e-mail.`,
      reason: `Vous recevez cet e-mail car ${org} vous a ajouté comme apporteur d'affaires sur Reffo.`,
    },
  };
}

export const invitationsService = {
  /**
   * Creates (or replaces) the partner's pending invitation and e-mails the link to the
   * partner. Only the hash is stored: the plain token exists in that e-mail only.
   */
  async sendPartnerInvitation(
    ctx: AuthedContext,
    organizationId: string,
    rawPartnerId: string,
  ): Promise<PartnerInvitationSent> {
    const access = await requireWrite(ctx, organizationId, "invitations.manage");
    const partnerId = uuidSchema.safeParse(rawPartnerId);
    if (!partnerId.success) throw new AppError("NOT_FOUND");

    const { data: partner, error } = await ctx.db
      .from("partners")
      .select("id, email, status, first_name, partner_members(revoked_at)")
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

    const token = await issueToken(invitationId);

    const [{ data: invitation, error: readError }, { data: organization, error: orgError }] =
      await Promise.all([
        ctx.db.from("invitations").select("expires_at").eq("id", invitationId).single(),
        ctx.db.from("organizations").select("name").eq("id", access.organizationId).single(),
      ]);
    if (readError) throw readError;
    if (orgError) throw orgError;

    const url = new URL(`/invitations/${token}`, env().NEXT_PUBLIC_PARTNER_APP_URL).toString();
    const emailed = await sendEmail(
      partnerInvitationEmail({
        to: partner.email,
        firstName: partner.first_name,
        organizationName: organization.name,
        url,
        expiresAt: invitation.expires_at,
      }),
      ctx.log,
    );
    if (!emailed && env().REFFO_ENV === "production") {
      throw new AppError("SERVICE_UNAVAILABLE", "L'e-mail d'invitation n'a pas pu être envoyé.");
    }
    ctx.log.info("invitation.partner_sent", { partnerId: partner.id, emailed });

    return {
      email: partner.email,
      expiresAt: invitation.expires_at,
      emailed,
      ...(emailed ? {} : { devUrl: url }),
    };
  },

  /** Invites a co-owner by e-mail; a new invitation to the same address replaces the previous one. */
  async sendMemberInvitation(
    ctx: AuthedContext,
    organizationId: string,
    input: InviteMemberInput,
  ): Promise<MemberInvitationSent> {
    const access = await requireWrite(ctx, organizationId, "members.manage");
    const email = input.email.trim().toLowerCase();

    const { data: profile, error: profileError } = await service()
      .from("profiles")
      .select("id")
      .eq("email", email)
      .maybeSingle();
    if (profileError) throw profileError;
    if (profile) {
      const { data: member, error: memberError } = await service()
        .from("organization_members")
        .select("id")
        .eq("organization_id", access.organizationId)
        .eq("user_id", profile.id)
        .eq("status", "active")
        .maybeSingle();
      if (memberError) throw memberError;
      if (member) {
        throw new AppError("INVALID_STATE", "Cette personne fait déjà partie de l'organisation.");
      }
    }

    const { data: invitationId, error: inviteError } = await ctx.db.rpc("create_invitation", {
      p_organization_id: access.organizationId,
      p_kind: "member",
      p_email: email,
      p_role: "owner",
    });
    if (inviteError) throw inviteError;

    const token = await issueToken(invitationId);

    const [invitation, organization, inviter] = await Promise.all([
      ctx.db.from("invitations").select("expires_at").eq("id", invitationId).single(),
      ctx.db.from("organizations").select("name").eq("id", access.organizationId).single(),
      ctx.db.from("profiles").select("full_name").eq("id", ctx.user.id).maybeSingle(),
    ]);
    if (invitation.error) throw invitation.error;
    if (organization.error) throw organization.error;
    if (inviter.error) throw inviter.error;

    const url = new URL(`/invitations/${token}`, env().NEXT_PUBLIC_COMPANY_APP_URL).toString();
    const emailed = await sendEmail(
      memberInvitationEmail({
        to: email,
        inviterName: inviter.data?.full_name ?? ctx.user.email ?? organization.data.name,
        organizationName: organization.data.name,
        url,
        expiresAt: invitation.data.expires_at,
      }),
      ctx.log,
    );
    if (!emailed && env().REFFO_ENV === "production") {
      throw new AppError("SERVICE_UNAVAILABLE", "L'e-mail d'invitation n'a pas pu être envoyé.");
    }
    ctx.log.info("invitation.member_sent", { invitationId, emailed });

    return {
      email,
      expiresAt: invitation.data.expires_at,
      emailed,
      ...(emailed ? {} : { devUrl: url }),
    };
  },

  async revokeMemberInvitation(ctx: AuthedContext, organizationId: string, rawId: string) {
    const access = await requireWrite(ctx, organizationId, "members.manage");
    const invitationId = uuidSchema.safeParse(rawId);
    if (!invitationId.success) throw new AppError("NOT_FOUND");
    const { data, error } = await ctx.db
      .from("invitations")
      .select("id")
      .eq("id", invitationId.data)
      .eq("organization_id", access.organizationId)
      .eq("kind", "member")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new AppError("NOT_FOUND");
    const { error: revokeError } = await ctx.db.rpc("revoke_invitation", {
      p_invitation_id: data.id,
    });
    if (revokeError) throw revokeError;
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
