import { AuthHeading, AuthShell, ForgotPasswordForm } from "@reffo/auth/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { forgotPasswordAction } from "../actions";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default async function ForgotPasswordPage() {
  const t = await getTranslations("auth.forgot");
  return (
    <AuthShell
      footer={
        <Link href="/sign-in" className="text-fg font-medium hover:underline">
          {t("backToSignIn")}
        </Link>
      }
    >
      <AuthHeading title={t("title")} subtitle={t("subtitle")} />
      <ForgotPasswordForm action={forgotPasswordAction} />
    </AuthShell>
  );
}
