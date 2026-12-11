import { Card, Logo } from "@reffo/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getMe } from "@/lib/api";
import { SignOutButton } from "@/components/sign-out-button";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Créer votre organisation" };

export default async function OnboardingPage() {
  const [me, t] = await Promise.all([getMe(), getTranslations("onboarding")]);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-8 px-4 py-10">
      <div className="flex items-center justify-between">
        <Logo />
        <div className="text-fg-muted flex items-center gap-3 text-sm">
          <span className="hidden sm:inline">{me.email}</span>
          <SignOutButton />
        </div>
      </div>
      <Card className="p-6 sm:p-8">
        <div className="mb-6 flex flex-col gap-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
          <p className="text-fg-muted text-sm">{t("subtitle")}</p>
        </div>
        <OnboardingForm />
      </Card>
    </main>
  );
}
