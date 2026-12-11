import { AuthHeading, AuthShell, ResetPasswordForm } from "@reffo/auth/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { resetPasswordAction } from "../actions";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

// Reached through the recovery link: /auth/callback has opened a session first.
export default async function ResetPasswordPage() {
  const t = await getTranslations("auth.reset");
  return (
    <AuthShell>
      <AuthHeading title={t("title")} subtitle={t("subtitle")} />
      <ResetPasswordForm action={resetPasswordAction} doneHref="/" />
    </AuthShell>
  );
}
