import { AuthHeading, AuthShell, SignUpForm } from "@reffo/auth/ui";
import { LEGAL_PATHS } from "@reffo/utils";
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
        termsHref={`${website}${LEGAL_PATHS.companyTerms}`}
        privacyHref={`${website}${LEGAL_PATHS.privacy}`}
      />
    </AuthShell>
  );
}
