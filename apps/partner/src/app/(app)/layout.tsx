import { fetchNotifications } from "@reffo/auth/notifications/server";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { PartnerNotificationBell } from "@/components/notifications";
import { getMe, listPendingInvitations } from "@/lib/api";

export default async function PartnerLayout({ children }: { children: ReactNode }) {
  const [me, invitations, notifications] = await Promise.all([
    getMe(),
    listPendingInvitations(),
    fetchNotifications("partner").catch(() => null),
  ]);
  return (
    <AppShell
      user={{ name: me.fullName, email: me.email }}
      companies={me.partnerRelationships.map((r) => ({
        partnerId: r.partnerId,
        name: r.organizationName,
      }))}
      pendingInvitations={invitations.length}
      notifications={<PartnerNotificationBell initial={notifications} />}
    >
      {children}
    </AppShell>
  );
}
