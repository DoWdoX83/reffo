import "server-only";
import type { DbClient, Json } from "@reffo/database";
import type {
  ContractContent,
  ContractSignature,
  PartnerContract,
  SignatureChallenge,
} from "@reffo/types";
import { createContractSchema, signContractSchema, uuidSchema } from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";
import { findRule } from "@/modules/commission-rules/commission-rules.service";
import { requirePermission, requireWrite } from "@/modules/organizations/organizations.policy";
import { buildContractContent } from "./contract-template";
import { issueChallenge, recordSignature, service, verifyChallenge } from "./signature";

const CONTRACT_COLUMNS =
  "id, reference, status, content, content_hash, created_at, company_signed_at, partner_signed_at, contract_signatures(role, signer_name, signer_email, content_hash, method, signed_at, otp_verified_at)";

type ContractRow = {
  id: string;
  reference: string;
  status: PartnerContract["status"];
  content: unknown;
  content_hash: string;
  created_at: string;
  company_signed_at: string | null;
  partner_signed_at: string | null;
  contract_signatures: {
    role: ContractSignature["role"];
    signer_name: string;
    signer_email: string;
    content_hash: string;
    method: string;
    signed_at: string;
    otp_verified_at: string;
  }[];
};

function toContract(row: ContractRow): PartnerContract {
  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    contentHash: row.content_hash,
    content: row.content as ContractContent,
    createdAt: row.created_at,
    companySignedAt: row.company_signed_at,
    partnerSignedAt: row.partner_signed_at,
    signatures: row.contract_signatures
      .map((s) => ({
        role: s.role,
        signerName: s.signer_name,
        signerEmail: s.signer_email,
        contentHash: s.content_hash,
        method: s.method,
        signedAt: s.signed_at,
        otpVerifiedAt: s.otp_verified_at,
      }))
      .sort((a, b) => a.signedAt.localeCompare(b.signedAt)),
  };
}

function parseId(raw: string) {
  const id = uuidSchema.safeParse(raw);
  if (!id.success) throw new AppError("NOT_FOUND");
  return id.data;
}

/** Live (non-voided) contract of a partner, through the given client. */
async function liveContract(db: DbClient, partnerId: string): Promise<PartnerContract | null> {
  const { data, error } = await db
    .from("partner_contracts")
    .select(CONTRACT_COLUMNS)
    .eq("partner_id", partnerId)
    .neq("status", "voided")
    .maybeSingle();
  if (error) throw error;
  return data ? toContract(data as unknown as ContractRow) : null;
}

async function requireLive(db: DbClient, partnerId: string, status: PartnerContract["status"]) {
  const contract = await liveContract(db, partnerId);
  if (!contract) throw new AppError("NOT_FOUND", "Aucun contrat pour ce partenaire.");
  if (contract.status !== status) {
    throw new AppError("INVALID_STATE", "Ce contrat ne peut pas être signé dans son état actuel.");
  }
  return contract;
}

/** The pending invitation of the caller, with the partner it is for. */
async function pendingInvitation(ctx: AuthedContext, rawInvitationId: string) {
  const invitationId = parseId(rawInvitationId);
  const { data, error } = await ctx.db.rpc("my_pending_partner_invitations");
  if (error) throw error;
  const invitation = (data ?? []).find((i) => i.id === invitationId);
  if (!invitation) throw new AppError("INVITATION_INVALID");
  return invitation;
}

export const contractsService = {
  // ------------------------------------------------------------- company side

  async getForPartner(
    ctx: AuthedContext,
    organizationId: string,
    rawPartnerId: string,
  ): Promise<PartnerContract | null> {
    await requirePermission(ctx, organizationId, "partners.read");
    return liveContract(ctx.db, parseId(rawPartnerId));
  },

  /** Generates (or regenerates, while unsigned) the partner contract from a commission rule. */
  async create(
    ctx: AuthedContext,
    organizationId: string,
    rawPartnerId: string,
    rawInput: unknown,
  ): Promise<PartnerContract> {
    const access = await requireWrite(ctx, organizationId, "invitations.manage");
    await requirePermission(ctx, organizationId, "commission_rules.read");
    const partnerId = parseId(rawPartnerId);
    const input = createContractSchema.parse(rawInput);

    const [partnerResult, orgResult, settingsResult, rule] = await Promise.all([
      ctx.db
        .from("partners")
        .select(
          "id, kind, display_name, company_name, registration_number, first_name, last_name, email, city, status",
        )
        .eq("organization_id", access.organizationId)
        .eq("id", partnerId)
        .maybeSingle(),
      ctx.db.from("organizations").select("name").eq("id", access.organizationId).single(),
      ctx.db
        .from("organization_settings")
        .select("legal_name, legal_address, registration_number, vat_number")
        .eq("organization_id", access.organizationId)
        .maybeSingle(),
      findRule(ctx.db, access.organizationId, input.commissionRuleId),
    ]);
    if (partnerResult.error) throw partnerResult.error;
    if (orgResult.error) throw orgResult.error;
    if (settingsResult.error) throw settingsResult.error;
    const partner = partnerResult.data;
    if (!partner) throw new AppError("NOT_FOUND");
    if (partner.status === "archived")
      throw new AppError("INVALID_STATE", "Ce partenaire est archivé.");

    const settings = settingsResult.data;
    const contactName = [partner.first_name, partner.last_name].filter(Boolean).join(" ") || null;
    const content = buildContractContent({
      company: {
        name: orgResult.data.name,
        legalName: settings?.legal_name ?? null,
        address: settings?.legal_address ?? null,
        registrationNumber: settings?.registration_number ?? null,
        vatNumber: settings?.vat_number ?? null,
      },
      partner: {
        displayName: partner.display_name ?? contactName ?? partner.email ?? "Apporteur",
        kind: partner.kind,
        registrationNumber: partner.registration_number,
        contactName,
        email: partner.email,
        city: partner.city,
      },
      terms: {
        name: rule.name,
        version: rule.version,
        basis: rule.basis,
        ratePercent: rule.ratePercent,
        fixedAmountMinor: rule.fixedAmountMinor,
        minAmountMinor: rule.minAmountMinor,
        maxAmountMinor: rule.maxAmountMinor,
        tiered: rule.tiered,
        currency: rule.currency,
      },
    });

    const { error } = await service().rpc("create_partner_contract", {
      p_partner_id: partner.id,
      p_rule_version_id: rule.versionId,
      p_content: content as unknown as Json,
      p_created_by: ctx.user.id,
    });
    if (error) throw error;
    const contract = await liveContract(ctx.db, partner.id);
    if (!contract) throw new Error("contract not created");
    return contract;
  },

  async companyChallenge(
    ctx: AuthedContext,
    organizationId: string,
    rawPartnerId: string,
  ): Promise<SignatureChallenge> {
    await requireWrite(ctx, organizationId, "invitations.manage");
    const contract = await requireLive(ctx.db, parseId(rawPartnerId), "awaiting_company");
    return issueChallenge(ctx, contract, "company");
  },

  async companySign(
    ctx: AuthedContext,
    organizationId: string,
    rawPartnerId: string,
    rawInput: unknown,
  ): Promise<PartnerContract> {
    await requireWrite(ctx, organizationId, "invitations.manage");
    const partnerId = parseId(rawPartnerId);
    const { code } = signContractSchema.parse(rawInput);
    const contract = await requireLive(ctx.db, partnerId, "awaiting_company");
    const verifiedAt = await verifyChallenge(ctx, contract.id, "company", code);
    await recordSignature(ctx, contract.id, "company", verifiedAt);
    return (await liveContract(ctx.db, partnerId)) as PartnerContract;
  },

  // ------------------------------------------------------------- partner side

  /**
   * Contract attached to a pending invitation of the caller (read before joining);
   * null while the company has not signed it.
   */
  async getForInvitation(
    ctx: AuthedContext,
    rawInvitationId: string,
  ): Promise<PartnerContract | null> {
    const invitation = await pendingInvitation(ctx, rawInvitationId);
    const contract = await liveContract(service(), invitation.partner_id);
    if (!contract || contract.status === "awaiting_company") return null;
    return contract;
  },

  async partnerChallenge(ctx: AuthedContext, rawInvitationId: string): Promise<SignatureChallenge> {
    const invitation = await pendingInvitation(ctx, rawInvitationId);
    const contract = await requireLive(service(), invitation.partner_id, "awaiting_partner");
    return issueChallenge(ctx, contract, "partner");
  },

  /** Signs the contract, then joins the company (the invitation requires the signature). */
  async partnerSignAndJoin(ctx: AuthedContext, rawInvitationId: string, rawInput: unknown) {
    const invitation = await pendingInvitation(ctx, rawInvitationId);
    const { code } = signContractSchema.parse(rawInput);
    const contract = await liveContract(service(), invitation.partner_id);
    if (!contract) throw new AppError("NOT_FOUND");
    if (contract.status === "awaiting_partner") {
      const verifiedAt = await verifyChallenge(ctx, contract.id, "partner", code);
      await recordSignature(ctx, contract.id, "partner", verifiedAt);
    } else if (contract.status !== "signed") {
      throw new AppError("INVALID_STATE");
    }
    const { error } = await ctx.db.rpc("accept_partner_invitation", {
      p_invitation_id: invitation.id,
    });
    if (error) throw error;
    return { partnerId: invitation.partner_id };
  },

  /** Contract of one of the caller's relationships (null for relationships predating contracts). */
  async getForRelationship(
    ctx: AuthedContext,
    rawPartnerId: string,
  ): Promise<PartnerContract | null> {
    const partnerId = parseId(rawPartnerId);
    const { data, error } = await ctx.db.rpc("my_partner_relationships");
    if (error) throw error;
    if (!(data ?? []).some((r: { partner_id: string }) => r.partner_id === partnerId)) {
      throw new AppError("NOT_FOUND");
    }
    return liveContract(service(), partnerId);
  },
};
