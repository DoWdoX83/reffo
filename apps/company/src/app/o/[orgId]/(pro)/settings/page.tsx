import type { CurrencyCode } from "@reffo/types";
import { Alert, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@reffo/ui";
import { type INDUSTRIES } from "@reffo/validation";
import type { Metadata } from "next";
import { getOrganization } from "@/lib/api";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Paramètres" };

type Industry = (typeof INDUSTRIES)[number];

export default async function SettingsPage({ params }: PageProps<"/o/[orgId]/settings">) {
  const { orgId } = await params;
  const organization = await getOrganization(orgId);
  const canUpdate = organization.permissions.includes("organization.update");
  const canWrite = organization.entitlements.access === "full";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Paramètres</h1>
        <p className="text-fg-muted">Informations générales de votre organisation.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Organisation</CardTitle>
          <CardDescription>
            Ces informations apparaissent dans votre espace et celui de vos apporteurs.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {!canUpdate && (
            <Alert tone="info">
              Votre rôle permet de consulter ces informations, pas de les modifier.
            </Alert>
          )}
          <SettingsForm
            organizationId={organization.id}
            readOnly={!canUpdate || !canWrite}
            defaultValues={{
              name: organization.name,
              industry: (organization.industry as Industry | null) ?? undefined,
              defaultCurrency: organization.defaultCurrency as CurrencyCode,
              country: organization.country ?? undefined,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
