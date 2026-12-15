import { fetchNotifications } from "@reffo/auth/notifications/server";
import { AppShell } from "@/components/app-shell";
import { CommissionSetupBanner } from "@/components/commission-setup-banner";
import { EntitlementBanner } from "@/components/entitlement-banner";
import { FreeTierBanner } from "@/components/free-tier-banner";
import { CompanyMessagesProvider } from "@/components/messages-provider";
import { CompanyNotificationBell } from "@/components/notifications";
import { UpgradeBanner } from "@/components/upgrade-banner";
import { getMe, getOrganization, hasFullAccess, listUnreadConversations } from "@/lib/api";

export default async function OrganizationLayout({ children, params }: LayoutProps<"/o/[orgId]">) {
  const { orgId } = await params;
  const [me, organization, notifications] = await Promise.all([
    getMe(),
    getOrganization(orgId),
    fetchNotifications("company").catch(() => null),
  ]);
  const locked = !hasFullAccess(organization);
  const access = organization.entitlements.access;
  const canMessage = organization.permissions.includes("messages.access") && access !== "suspended";
  const unread = canMessage ? await listUnreadConversations(orgId).catch(() => []) : [];

  const shell = (
    <AppShell
      organization={{ id: organization.id, name: organization.name }}
      organizations={me.organizations}
      user={{ name: me.fullName, email: me.email }}
      locked={locked}
      settleOpen={access === "read_only"}
      canMessage={canMessage}
      canManageIntegrations={organization.permissions.includes("settings.manage")}
      canViewTeam={organization.permissions.includes("members.read")}
      notifications={<CompanyNotificationBell organizationId={orgId} initial={notifications} />}
      banner={
        access === "suspended" ? (
          <EntitlementBanner entitlements={organization.entitlements} />
        ) : locked ? (
          <UpgradeBanner organizationId={orgId} />
        ) : organization.commissionPayoutMode === null &&
          organization.permissions.includes("commission_rules.manage") ? (
          <CommissionSetupBanner organizationId={orgId} />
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

  return canMessage ? (
    <CompanyMessagesProvider organizationId={orgId} userId={me.id} initialUnread={unread}>
      {shell}
    </CompanyMessagesProvider>
  ) : (
    shell
  );
}
