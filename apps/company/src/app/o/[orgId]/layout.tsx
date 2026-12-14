import { fetchNotifications } from "@reffo/auth/notifications/server";
import { AppShell } from "@/components/app-shell";
import { EntitlementBanner } from "@/components/entitlement-banner";
import { FreeTierBanner } from "@/components/free-tier-banner";
import { CompanyNotificationBell } from "@/components/notifications";
import { UpgradeBanner } from "@/components/upgrade-banner";
import { getMe, getOrganization, hasFullAccess } from "@/lib/api";

export default async function OrganizationLayout({ children, params }: LayoutProps<"/o/[orgId]">) {
  const { orgId } = await params;
  const [me, organization, notifications] = await Promise.all([
    getMe(),
    getOrganization(orgId),
    fetchNotifications("company").catch(() => null),
  ]);
  const locked = !hasFullAccess(organization);

  return (
    <AppShell
      organization={{ id: organization.id, name: organization.name }}
      organizations={me.organizations}
      user={{ name: me.fullName, email: me.email }}
      locked={locked}
      canManageIntegrations={organization.permissions.includes("settings.manage")}
      notifications={<CompanyNotificationBell organizationId={orgId} initial={notifications} />}
      banner={
        organization.entitlements.access === "suspended" ? (
          <EntitlementBanner entitlements={organization.entitlements} />
        ) : locked ? (
          <UpgradeBanner organizationId={orgId} />
        ) : organization.entitlements.freeTier ? (
          <FreeTierBanner
            organizationId={orgId}
            entitlements={organization.entitlements}
            canSubscribe={organization.permissions.includes("billing.manage")}
          />
        ) : null
      }
    >
      {children}
    </AppShell>
  );
}
