import "server-only";
import type { Entitlements, Permission } from "@reffo/types";
import { uuidSchema } from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";
import { organizationsRepository } from "./organizations.repository";

export type OrganizationAccess = {
  organizationId: string;
  permissions: Set<Permission>;
  entitlements: Entitlements;
};

type RawEntitlements = {
  access: Entitlements["access"];
  reason: string;
  plan_id: string | null;
  features: string[];
  max_active_partners: number | null;
  max_internal_members: number | null;
  trial_ends_at: string | null;
  free_tier?: boolean;
  license_ends_at?: string | null;
};

export function mapEntitlements(raw: RawEntitlements): Entitlements {
  return {
    access: raw.access,
    reason: raw.reason,
    planId: raw.plan_id,
    features: raw.features ?? [],
    maxActivePartners: raw.max_active_partners,
    maxInternalMembers: raw.max_internal_members,
    trialEndsAt: raw.trial_ends_at,
    freeTier: raw.free_tier ?? false,
    license: raw.license_ends_at
      ? { endsAt: raw.license_ends_at === "infinity" ? null : raw.license_ends_at }
      : null,
  };
}

const cache = new WeakMap<AuthedContext, Map<string, Promise<OrganizationAccess>>>();

/**
 * Resolves the caller's access to an organization from the database (never from the
 * client). Non-members get 404 so the existence of other organizations is not revealed.
 * Results are memoized per request.
 */
export function loadOrganizationAccess(ctx: AuthedContext, rawOrganizationId: string) {
  const parsed = uuidSchema.safeParse(rawOrganizationId);
  if (!parsed.success) throw new AppError("NOT_FOUND");
  const organizationId = parsed.data;

  let perRequest = cache.get(ctx);
  if (!perRequest) {
    perRequest = new Map();
    cache.set(ctx, perRequest);
  }
  const existing = perRequest.get(organizationId);
  if (existing) return existing;

  const promise = (async (): Promise<OrganizationAccess> => {
    const [permissions, entitlements] = await Promise.all([
      organizationsRepository.permissions(ctx.db, organizationId),
      organizationsRepository.entitlements(ctx.db, organizationId),
    ]);
    if (permissions.error) throw permissions.error;
    if (!permissions.data?.length) throw new AppError("NOT_FOUND");
    if (entitlements.error) throw entitlements.error;
    return {
      organizationId,
      permissions: new Set(permissions.data as Permission[]),
      entitlements: mapEntitlements(entitlements.data as unknown as RawEntitlements),
    };
  })();
  perRequest.set(organizationId, promise);
  return promise;
}

/** Requires a permission. Members lacking it get 403. */
export async function requirePermission(
  ctx: AuthedContext,
  organizationId: string,
  permission: Permission,
) {
  const access = await loadOrganizationAccess(ctx, organizationId);
  if (!access.permissions.has(permission)) throw new AppError("FORBIDDEN");
  return access;
}

/** Requires a permission AND an organization allowed to write (subscription + status). */
export async function requireWrite(
  ctx: AuthedContext,
  organizationId: string,
  permission: Permission,
) {
  const access = await requirePermission(ctx, organizationId, permission);
  if (access.entitlements.access === "suspended") throw new AppError("ORGANIZATION_SUSPENDED");
  if (access.entitlements.access !== "full") throw new AppError("SUBSCRIPTION_READ_ONLY");
  return access;
}
