import { Alert } from "@reffo/ui";
import type { Metadata } from "next";
import { getCrmIntegration, getOrganization, listCrmDeliveries } from "@/lib/api";
import { CrmIntegrationForm } from "./crm-integration-form";
import { DeliveriesList } from "./deliveries-list";

export const metadata: Metadata = { title: "Intégrations" };

export default async function IntegrationsPage({ params }: PageProps<"/o/[orgId]/integrations">) {
  const { orgId } = await params;
  const organization = await getOrganization(orgId);
  const allowed = organization.permissions.includes("settings.manage");

  const header = (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold tracking-tight">Intégrations</h1>
      <p className="text-fg-muted">
        Envoyez automatiquement chaque affaire transmise par vos apporteurs vers votre CRM.
      </p>
    </div>
  );

  if (!allowed) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <Alert tone="info">
          Seuls les propriétaires et administrateurs de l&apos;organisation peuvent configurer les
          intégrations.
        </Alert>
      </div>
    );
  }

  const [integration, deliveries] = await Promise.all([
    getCrmIntegration(orgId),
    listCrmDeliveries(orgId),
  ]);
  const readOnly = organization.entitlements.access !== "full";

  return (
    <div className="flex flex-col gap-6">
      {header}
      <CrmIntegrationForm organizationId={orgId} integration={integration} readOnly={readOnly} />
      {integration && (
        <DeliveriesList organizationId={orgId} deliveries={deliveries} readOnly={readOnly} />
      )}
    </div>
  );
}
