import "server-only";
import type { LocaleCode, Me } from "@reffo/types";
import { updateProfileSchema, type UpdateProfileInput } from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";
import { organizationsService } from "@/modules/organizations/organizations.service";
import { meRepository as repo } from "./me.repository";

export const meService = {
  async get(ctx: AuthedContext): Promise<Me> {
    const [profile, admin, relationships, organizations, authUser] = await Promise.all([
      repo.profile(ctx.db, ctx.user.id),
      repo.isPlatformAdmin(ctx.db, ctx.user.id),
      repo.partnerRelationships(ctx.db),
      organizationsService.list(ctx),
      // Authoritative e-mail verification state comes from the Auth server, not from
      // user-editable metadata embedded in the token.
      ctx.db.auth.getUser(ctx.user.accessToken),
    ]);
    if (profile.error) throw profile.error;
    if (admin.error) throw admin.error;
    if (relationships.error) throw relationships.error;
    if (!profile.data) throw new AppError("NOT_FOUND");

    return {
      id: profile.data.id,
      email: profile.data.email,
      fullName: profile.data.full_name,
      locale: profile.data.locale as LocaleCode,
      timezone: profile.data.timezone,
      emailVerified: Boolean(authUser.data.user?.email_confirmed_at),
      mfaLevel: ctx.user.aal,
      isPlatformAdmin: Boolean(admin.data),
      organizations,
      partnerRelationships: (relationships.data ?? []).map((r) => ({
        partnerId: r.partner_id,
        partnerDisplayName: r.partner_display_name,
        organizationId: r.organization_id,
        organizationName: r.organization_name,
        brandColor: r.brand_color,
        logoPath: r.logo_path,
        commissionPayoutMode: r.commission_payout_mode,
      })),
    };
  },

  async update(ctx: AuthedContext, rawInput: UpdateProfileInput): Promise<Me> {
    const input = updateProfileSchema.parse(rawInput);
    const { error } = await repo.updateProfile(ctx.db, ctx.user.id, {
      full_name: input.fullName,
      locale: input.locale,
      timezone: input.timezone,
      marketing_consent: input.marketingConsent,
      marketing_consent_at:
        input.marketingConsent === undefined
          ? undefined
          : input.marketingConsent
            ? new Date().toISOString()
            : null,
    });
    if (error) throw error;
    return this.get(ctx);
  },
};
