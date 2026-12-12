"use server";

import { serverApi } from "@reffo/auth/server";
import type { AdminCompanyInvitation, ApiSuccess } from "@reffo/types";
import {
  adminCompanyInvitationSchema,
  adminFeatureFlagSchema,
  adminFeeScheduleSchema,
  adminFreeTierSchema,
  adminGrantLicenseSchema,
  adminOrganizationStatusSchema,
  uuidSchema,
} from "@reffo/validation";
import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "./action-result";

const invalid = { ok: false as const, message: "Certaines informations sont invalides." };

async function run(fn: () => Promise<unknown>, path: string): Promise<ActionResult> {
  try {
    await fn();
    revalidatePath(path, "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}

export async function setOrganizationStatusAction(
  organizationId: string,
  input: unknown,
): Promise<ActionResult> {
  const id = uuidSchema.safeParse(organizationId);
  const parsed = adminOrganizationStatusSchema.safeParse(input);
  if (!id.success) return invalid;
  if (!parsed.success) return toActionError(parsed.error);
  return run(async () => {
    const api = await serverApi("admin");
    await api.put(`admin/organizations/${id.data}/status`, { body: parsed.data });
  }, "/organizations");
}

export async function grantLicenseAction(
  organizationId: string,
  input: unknown,
): Promise<ActionResult> {
  const id = uuidSchema.safeParse(organizationId);
  const parsed = adminGrantLicenseSchema.safeParse(input);
  if (!id.success) return invalid;
  if (!parsed.success) return toActionError(parsed.error);
  return run(async () => {
    const api = await serverApi("admin");
    await api.post<ApiSuccess<{ id: string }>>(`admin/organizations/${id.data}/licenses`, {
      body: parsed.data,
    });
  }, "/organizations");
}

export async function setFreeTierAction(
  organizationId: string,
  input: unknown,
): Promise<ActionResult> {
  const id = uuidSchema.safeParse(organizationId);
  const parsed = adminFreeTierSchema.safeParse(input);
  if (!id.success) return invalid;
  if (!parsed.success) return toActionError(parsed.error);
  return run(async () => {
    const api = await serverApi("admin");
    await api.put(`admin/organizations/${id.data}/free-tier`, { body: parsed.data });
  }, "/organizations");
}

export async function revokeOverrideAction(overrideId: string): Promise<ActionResult> {
  const id = uuidSchema.safeParse(overrideId);
  if (!id.success) return invalid;
  return run(async () => {
    const api = await serverApi("admin");
    await api.delete(`admin/overrides/${id.data}`);
  }, "/organizations");
}

export async function updateFeeScheduleAction(input: unknown): Promise<ActionResult> {
  const parsed = adminFeeScheduleSchema.safeParse(input);
  if (!parsed.success) return toActionError(parsed.error);
  return run(async () => {
    const api = await serverApi("admin");
    await api.put("admin/fee-schedule", { body: parsed.data });
  }, "/settings");
}

export async function setFeatureFlagAction(key: string, input: unknown): Promise<ActionResult> {
  const parsed = adminFeatureFlagSchema.safeParse(input);
  if (!/^[a-z0-9_]{1,64}$/.test(key)) return invalid;
  if (!parsed.success) return toActionError(parsed.error);
  return run(async () => {
    const api = await serverApi("admin");
    await api.put(`admin/feature-flags/${key}`, { body: parsed.data });
  }, "/settings");
}

export async function inviteCompanyAction(
  input: unknown,
): Promise<ActionResult<AdminCompanyInvitation>> {
  const parsed = adminCompanyInvitationSchema.safeParse(input);
  if (!parsed.success) return toActionError(parsed.error);
  try {
    const api = await serverApi("admin");
    const { data } = await api.post<ApiSuccess<AdminCompanyInvitation>>(
      "admin/company-invitations",
      { body: parsed.data },
    );
    revalidatePath("/users");
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}
