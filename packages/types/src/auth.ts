/**
 * Permission keys. The authoritative role → permission matrix lives in PostgreSQL
 * (public.role_permissions) and is enforced by RLS; the API returns the caller's
 * effective permissions so interfaces never hard-code the matrix.
 */
export type Permission =
  | "organization.read"
  | "organization.update"
  | "members.read"
  | "members.manage"
  | "billing.read"
  | "billing.manage"
  | "settings.manage"
  | "partners.read"
  | "partners.create"
  | "partners.update"
  | "partners.archive"
  | "partner_notes.read"
  | "partner_notes.write"
  | "invitations.manage"
  | "deals.read"
  | "deals.create"
  | "deals.update"
  | "deals.archive"
  | "deal_financials.read"
  | "deal_financials.write"
  | "deal_comments.internal"
  | "deal_comments.shared"
  | "deal_documents.read"
  | "deal_documents.write"
  | "pipelines.manage"
  | "commission_rules.read"
  | "commission_rules.manage"
  | "commissions.read"
  | "commissions.approve"
  | "commissions.cancel"
  | "commissions.adjust"
  | "commissions.recalculate"
  | "payments.read"
  | "payments.create"
  | "payments.reverse"
  | "analytics.read"
  | "exports.read"
  | "audit.read"
  | "messages.access";

export const MEMBER_ROLES = ["owner", "admin", "manager", "finance"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];

/** Roles that can be granted through an invitation (owner is transferred, never invited). */
export const INVITABLE_MEMBER_ROLES = ["admin", "manager", "finance"] as const;
export type InvitableMemberRole = (typeof INVITABLE_MEMBER_ROLES)[number];

export type ReffoApp = "website" | "company" | "partner" | "admin";
