import { AuthHeading, AuthShell, ResendConfirmationButton } from "@reffo/auth/ui";
import { emailSchema } from "@reffo/validation";
import { MailCheck } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { resendConfirmationAction } from "../actions";

export const metadata: Metadata = { title: "Vérifiez votre e-mail" };

export default async function CheckEmailPage({ searchParams }: PageProps<"/check-email">) {
  const { email: raw } = await searchParams;
  const parsed = emailSchema.safeParse(raw);
  const email = parsed.success ? parsed.data : "";
  const t = await getTranslations("auth.checkEmail");

  return (
    <AuthShell
      footer={
        <Link href="/sign-in" className="text-fg font-medium hover:underline">
          {t("backToSignIn")}
        </Link>
      }
    >
      <div className="rounded-card bg-primary-soft text-primary-fg-soft mb-5 flex size-12 items-center justify-center">
        <MailCheck className="size-5" aria-hidden="true" />
      </div>
      <AuthHeading title={t("title")} subtitle={t("body", { email: email || "indiquée" })} />
      {email && <ResendConfirmationButton action={resendConfirmationAction} email={email} />}
    </AuthShell>
  );
}
