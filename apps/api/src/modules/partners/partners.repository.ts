import "server-only";
import type { DbClient } from "@reffo/database";
import type { Json, TablesInsert } from "@reffo/database/types";
import type { PartnerStatus } from "@reffo/types";

export const PARTNER_COLUMNS =
  "id, kind, display_name, company_name, first_name, last_name, email, phone, city, country, status, registration_number, partnership_started_on, created_at, partner_members(revoked_at)";

/** Characters with a meaning in PostgREST filter strings or LIKE patterns. */
function searchTerm(raw: string) {
  return raw.replace(/[,()*%_\\"]/g, " ").trim();
}

/** Data access only: authorization is enforced by the policy layer and RLS. */
export const partnersRepository = {
  list(
    db: DbClient,
    organizationId: string,
    options: {
      search?: string;
      status?: PartnerStatus;
      range: [number, number];
    },
  ) {
    let query = db
      .from("partners")
      .select(PARTNER_COLUMNS, { count: "exact" })
      .eq("organization_id", organizationId);

    query = options.status ? query.eq("status", options.status) : query.neq("status", "archived");

    const term = options.search ? searchTerm(options.search) : "";
    if (term) query = query.or(`display_name.ilike.*${term}*,email.ilike.*${term}*`);

    return query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(...options.range);
  },

  findById(db: DbClient, organizationId: string, partnerId: string) {
    return db
      .from("partners")
      .select(PARTNER_COLUMNS)
      .eq("organization_id", organizationId)
      .eq("id", partnerId)
      .maybeSingle();
  },

  insert(db: DbClient, row: TablesInsert<"partners">) {
    return db.from("partners").insert(row).select(PARTNER_COLUMNS).single();
  },

  audit(db: DbClient, organizationId: string, action: string, partnerId: string, metadata: Json) {
    return db.rpc("record_audit_event", {
      p_organization_id: organizationId,
      p_action: action,
      p_entity_type: "partner",
      p_entity_id: partnerId,
      p_metadata: metadata,
    });
  },
};
