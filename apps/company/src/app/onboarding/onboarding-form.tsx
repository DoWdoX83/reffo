"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { OrganizationForm } from "@/components/organization-form";
import { createOrganizationAction } from "./actions";

export function OnboardingForm() {
  const t = useTranslations("onboarding");
  const router = useRouter();
  return (
    <OrganizationForm
      submitLabel={t("submit")}
      action={createOrganizationAction}
      onSuccess={({ id }) => {
        router.replace(`/o/${id}/billing`);
        router.refresh();
      }}
      footer={<p className="text-fg-muted text-sm">{t("billingNote")}</p>}
    />
  );
}
