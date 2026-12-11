import { AuthHeading, AuthShell, SignUpForm } from "@reffo/auth/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { signUpAction } from "../actions";

export const metadata: Metadata = { title: "Créer un compte" };

export default async function SignUpPage() {
  const t = await getTranslations("auth.signUp");
  const website = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "";
  return (
    <AuthShell>
      <AuthHeading title={t("title")} subtitle={t("subtitle")} />
      <SignUpForm
        action={signUpAction}
        signedInHref="/onboarding"
        termsHref={`${website}/legal/terms`}
        privacyHref={`${website}/legal/privacy`}
      />
    </AuthShell>
  );
}
