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
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@reffo/validation";
import { redirect } from "next/navigation";

const APP = "partner" as const;
const invalid: FlowResult = { ok: false, message: "Certaines informations sont invalides." };

export async function signInAction(input: unknown): Promise<FlowResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return signInWithPassword(APP, parsed.data.email, parsed.data.password);
}

/** `next` is bound by the page (e.g. the invitation the partner came from). */
export async function signUpAction(next: string, input: unknown): Promise<FlowResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return signUp(APP, { ...parsed.data, next: safeNextPath(next) });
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
