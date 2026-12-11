"use client";

import { toast } from "@reffo/ui";
import { useRouter } from "next/navigation";
import { OrganizationForm, type OrganizationFormValues } from "@/components/organization-form";
import { updateOrganizationAction } from "./actions";

export function SettingsForm({
  organizationId,
  defaultValues,
  readOnly,
}: {
  organizationId: string;
  defaultValues: OrganizationFormValues;
  readOnly: boolean;
}) {
  const router = useRouter();
  return (
    <OrganizationForm
      defaultValues={defaultValues}
      readOnly={readOnly}
      submitLabel="Enregistrer"
      action={(values) => updateOrganizationAction(organizationId, values)}
      onSuccess={() => {
        toast.success("Organisation mise à jour.");
        router.refresh();
      }}
    />
  );
}
