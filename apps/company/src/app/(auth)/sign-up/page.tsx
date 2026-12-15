import { AuthHeading, AuthShell, SignUpForm } from "@reffo/auth/ui";
import { safeNextPath } from "@reffo/auth/redirect";
import { LEGAL_PATHS } from "@reffo/utils";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { signUpAction } from "../actions";

export const metadata: Metadata = { title: "Créer un compte" };

export default async function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  const params = await searchParams;
  const t = await getTranslations("auth.signUp");
  const next = safeNextPath(typeof params.next === "string" ? params.next : null, "/onboarding");
  const website = process.env.NEXT_PUBLIC_WEBSITE_URL ?? "";
  return (
    <AuthShell>
      <AuthHeading title={t("title")} subtitle={t("subtitle")} />
      <SignUpForm
        action={signUpAction.bind(null, next)}
        signInHref={`/sign-in?next=${encodeURIComponent(next)}`}
        signedInHref={next}
        termsHref={`${website}${LEGAL_PATHS.companyTerms}`}
        privacyHref={`${website}${LEGAL_PATHS.privacy}`}
      />
    </AuthShell>
  );
}
