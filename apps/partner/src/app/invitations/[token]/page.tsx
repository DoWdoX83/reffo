import { AuthHeading, AuthShell } from "@reffo/auth/ui";
import { getSessionUser } from "@reffo/auth/server";
import { Alert, Button } from "@reffo/ui";
import { Handshake } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { switchAccountAction } from "@/app/(auth)/actions";
import { getInvitationPreview } from "@/lib/api";

export const metadata: Metadata = { title: "Invitation" };

export default async function InvitationPage({ params }: PageProps<"/invitations/[token]">) {
  const { token } = await params;
  const [preview, user, t] = await Promise.all([
    getInvitationPreview(token),
    getSessionUser("partner"),
    getTranslations("partnerInvitation"),
  ]);
  const next = encodeURIComponent(`/invitations/${token}`);

  const usable = preview?.kind === "partner" && preview.status === "pending";
  if (user && usable && preview.forCurrentUser) {
    redirect(`/?invitation=${encodeURIComponent(token)}`);
  }

  return (
    <AuthShell
      footer={
        user ? (
          <Link href="/" className="text-fg font-medium hover:underline">
            {t("goHome")}
          </Link>
        ) : null
      }
    >
      <div className="rounded-card bg-primary-soft text-primary-fg-soft mb-5 flex size-12 items-center justify-center">
        <Handshake className="size-5" aria-hidden="true" />
      </div>

      {!preview || preview.kind !== "partner" ? (
        <>
          <AuthHeading title={t("invalidTitle")} subtitle={t("invalidDescription")} />
        </>
      ) : !usable ? (
        <>
          <AuthHeading
            title={t("unavailableTitle")}
            subtitle={t(`status.${preview.status}`, { organization: preview.organizationName })}
          />
          {user && preview.status === "accepted" && (
            <Button asChild className="w-full">
              <Link href="/">{t("goHome")}</Link>
            </Button>
          )}
        </>
      ) : (
        <>
          <AuthHeading
            title={t("title", { organization: preview.organizationName })}
            subtitle={t("subtitle", { organization: preview.organizationName })}
          />
          <div className="flex flex-col gap-4">
            {user ? (
              <>
                <Alert tone="warning">
                  {t("emailMismatch", { invited: preview.emailHint, current: user.email ?? "" })}
                </Alert>
                <form action={switchAccountAction.bind(null, token)}>
                  <Button type="submit" className="w-full">
                    {t("switchAccount")}
                  </Button>
                </form>
              </>
            ) : (
              <>
                <Alert tone="info">{t("emailHint", { email: preview.emailHint })}</Alert>
                <div className="flex flex-col gap-2">
                  <Button asChild className="w-full">
                    <Link href={`/sign-up?next=${next}`}>{t("signUp")}</Link>
                  </Button>
                  <Button asChild variant="secondary" className="w-full">
                    <Link href={`/sign-in?next=${next}`}>{t("signIn")}</Link>
                  </Button>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </AuthShell>
  );
}
