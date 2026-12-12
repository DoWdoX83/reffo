import type { Tables } from "@reffo/database/types";
import type { PartnerDetail, PartnerSummary } from "@reffo/types";

type PartnerRow = Pick<
  Tables<"partners">,
  | "id"
  | "kind"
  | "display_name"
  | "company_name"
  | "first_name"
  | "last_name"
  | "email"
  | "phone"
  | "city"
  | "country"
  | "status"
  | "registration_number"
  | "partnership_started_on"
  | "created_at"
> & { partner_members: { revoked_at: string | null }[] | null };

export function toPartnerSummary(row: PartnerRow): PartnerSummary {
  return {
    id: row.id,
    kind: row.kind,
    displayName: row.display_name ?? "",
    companyName: row.company_name,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    city: row.city,
    status: row.status,
    hasAccount: (row.partner_members ?? []).some((m) => m.revoked_at === null),
    createdAt: row.created_at,
  };
}

export function toPartnerDetail(row: PartnerRow, dealCount = 0): PartnerDetail {
  return {
    ...toPartnerSummary(row),
    registrationNumber: row.registration_number,
    country: row.country,
    partnershipStartedOn: row.partnership_started_on,
    dealCount,
  };
}
