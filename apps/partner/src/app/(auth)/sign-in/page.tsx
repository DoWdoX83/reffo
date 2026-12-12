import { AuthHeading, AuthShell, SignInForm } from "@reffo/auth/ui";
import { safeNextPath } from "@reffo/auth/redirect";
import { Alert } from "@reffo/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { signInAction } from "../actions";

export const metadata: Metadata = { title: "Connexion" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const t = await getTranslations("auth.signIn");
  const tp = await getTranslations("partnerAuth.signIn");
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  const notice =
    params.error === "link_invalid" ? (
      <Alert tone="warning">{t("linkInvalid")}</Alert>
    ) : params.notice === "password_updated" ? (
      <Alert tone="success">{t("passwordUpdated")}</Alert>
    ) : null;

  return (
    <AuthShell>
      <AuthHeading title={t("title")} subtitle={tp("subtitle")} />
      <SignInForm
        action={signInAction}
        next={next}
        signUpHref={`/sign-up?next=${encodeURIComponent(next)}`}
        notice={notice}
      />
    </AuthShell>
  );
}
