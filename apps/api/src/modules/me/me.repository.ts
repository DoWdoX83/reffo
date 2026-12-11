import "server-only";
import type { DbClient } from "@reffo/database";

export const meRepository = {
  profile(db: DbClient, userId: string) {
    return db
      .from("profiles")
      .select("id, email, full_name, locale, timezone, marketing_consent")
      .eq("id", userId)
      .maybeSingle();
  },

  isPlatformAdmin(db: DbClient, userId: string) {
    return db.from("platform_admins").select("user_id").eq("user_id", userId).maybeSingle();
  },

  partnerRelationships(db: DbClient) {
    return db.rpc("my_partner_relationships");
  },

  updateProfile(
    db: DbClient,
    userId: string,
    patch: {
      full_name?: string;
      locale?: string;
      timezone?: string;
      marketing_consent?: boolean;
      marketing_consent_at?: string | null;
    },
  ) {
    return db.from("profiles").update(patch).eq("id", userId).select("id").maybeSingle();
  },
};
