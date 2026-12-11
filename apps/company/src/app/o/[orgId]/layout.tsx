import { AppShell } from "@/components/app-shell";
import { EntitlementBanner } from "@/components/entitlement-banner";
import { UpgradeBanner } from "@/components/upgrade-banner";
import { getMe, getOrganization, hasFullAccess } from "@/lib/api";

export default async function OrganizationLayout({ children, params }: LayoutProps<"/o/[orgId]">) {
  const { orgId } = await params;
  const [me, organization] = await Promise.all([getMe(), getOrganization(orgId)]);
  const locked = !(await hasFullAccess(organization));

  return (
    <AppShell
      organization={{ id: organization.id, name: organization.name }}
      organizations={me.organizations}
      user={{ name: me.fullName, email: me.email }}
      locked={locked}
      devAccessToggle={process.env.NODE_ENV === "development"}
      banner={
        organization.entitlements.access === "suspended" ? (
          <EntitlementBanner entitlements={organization.entitlements} />
        ) : locked ? (
          <UpgradeBanner organizationId={orgId} />
        ) : null
      }
    >
      {children}
    </AppShell>
  );
}
