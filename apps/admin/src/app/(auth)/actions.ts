"use server";

import {
  requestPasswordReset,
  signInWithPassword,
  signOut,
  updatePassword,
  type FlowResult,
} from "@reffo/auth/flows";
import { forgotPasswordSchema, resetPasswordSchema, signInSchema } from "@reffo/validation";
import { redirect } from "next/navigation";

const APP = "admin" as const;
const invalid: FlowResult = { ok: false, message: "Certaines informations sont invalides." };

export async function signInAction(input: unknown): Promise<FlowResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return invalid;
  return signInWithPassword(APP, parsed.data.email, parsed.data.password);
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
