import "server-only";
import type { MemberRole, OrganizationTeam } from "@reffo/types";
import { uuidSchema } from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";
import { requirePermission, requireWrite } from "@/modules/organizations/organizations.policy";

export const membersService = {
  async team(ctx: AuthedContext, organizationId: string): Promise<OrganizationTeam> {
    const access = await requirePermission(ctx, organizationId, "members.read");

    const { data: members, error } = await ctx.db
      .from("organization_members")
      .select("id, user_id, role, created_at")
      .eq("organization_id", access.organizationId)
      .eq("status", "active")
      .order("created_at");
    if (error) throw error;

    const [profiles, invitations] = await Promise.all([
      ctx.db
        .from("profiles")
        .select("id, full_name, email")
        .in(
          "id",
          members.map((m) => m.user_id),
        ),
      access.permissions.has("invitations.manage")
        ? ctx.db
            .from("invitations")
            .select("id, email, role, expires_at, created_at")
            .eq("organization_id", access.organizationId)
            .eq("kind", "member")
            .eq("status", "pending")
            .gt("expires_at", new Date().toISOString())
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (profiles.error) throw profiles.error;
    if (invitations.error) throw invitations.error;

    const byId = new Map(profiles.data.map((p) => [p.id, p]));
    return {
      members: members.map((m) => ({
        id: m.id,
        fullName: byId.get(m.user_id)?.full_name ?? null,
        email: byId.get(m.user_id)?.email ?? "",
        role: m.role as MemberRole,
        joinedAt: m.created_at,
        isCurrentUser: m.user_id === ctx.user.id,
      })),
      invitations: (invitations.data ?? []).map((i) => ({
        id: i.id,
        email: i.email,
        role: (i.role ?? "owner") as MemberRole,
        expiresAt: i.expires_at,
        createdAt: i.created_at,
      })),
    };
  },

  /** Removes a member (soft); members may also remove themselves to leave. */
  async remove(ctx: AuthedContext, organizationId: string, rawMemberId: string) {
    const memberId = uuidSchema.safeParse(rawMemberId);
    if (!memberId.success) throw new AppError("NOT_FOUND");
    const access = await requireWrite(ctx, organizationId, "members.read");
    const { data, error } = await ctx.db
      .from("organization_members")
      .select("id")
      .eq("id", memberId.data)
      .eq("organization_id", access.organizationId)
      .eq("status", "active")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new AppError("NOT_FOUND");
    const { error: removeError } = await ctx.db.rpc("remove_member", { p_member_id: data.id });
    if (removeError) throw removeError;
    ctx.log.info("members.removed", { memberId: data.id });
  },
};
