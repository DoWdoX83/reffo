"use server";

import {
  requestPasswordReset,
  resendConfirmation,
  signInWithPassword,
  signOut,
  signUp,
  updatePassword,
  type FlowResult,
} from "@reffo/auth/flows";
import { safeNextPath } from "@reffo/auth/redirect";
import {
  emailSchema,
  forgotPasswordSchema,
  type OutreachAttribution,
  outreachAttributionSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@reffo/validation";
import { redirect } from "next/navigation";

const APP = "company" as const;
const invalid: FlowResult = { ok: false, message: "Certaines informations sont invalides." };

export async function signInAction(input: unknown): Promise<FlowResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return signInWithPassword(APP, parsed.data.email, parsed.data.password);
}

/**
 * `next` is bound by the page: the invitation the person came from, otherwise onboarding.
 * `outreach` is the campaign attribution read from the UTM parameters, if any.
 */
export async function signUpAction(
  next: string,
  outreach: OutreachAttribution | null,
  input: unknown,
): Promise<FlowResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return invalid;
  const attribution = outreach ? outreachAttributionSchema.safeParse(outreach) : null;
  return signUp(APP, {
    ...parsed.data,
    next: safeNextPath(next, "/onboarding"),
    outreach: attribution?.success ? attribution.data : undefined,
  });
}

export async function resendConfirmationAction(input: unknown): Promise<FlowResult> {
  const parsed = emailSchema.safeParse((input as { email?: unknown })?.email);
  if (!parsed.success) return invalid;
  return resendConfirmation(APP, parsed.data);
}

export async function forgotPasswordAction(input: unknown): Promise<FlowResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return requestPasswordReset(APP, parsed.data.email);
}

export async function resetPasswordAction(input: unknown): Promise<FlowResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return updatePassword(APP, parsed.data.password);
}

export async function signOutAction() {
  await signOut(APP);
  redirect("/sign-in");
}

/** Signs out then comes back to the invitation, to use the invited address. */
export async function switchAccountAction(token: string) {
  await signOut(APP);
  const next = /^[A-Za-z0-9_-]{32,128}$/.test(token) ? `/invitations/${token}` : "/";
  redirect(`/sign-in?next=${encodeURIComponent(next)}`);
}
