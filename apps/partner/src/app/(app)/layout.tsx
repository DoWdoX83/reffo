import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { getMe, listPendingInvitations } from "@/lib/api";

export default async function PartnerLayout({ children }: { children: ReactNode }) {
  const [me, invitations] = await Promise.all([getMe(), listPendingInvitations()]);
  return (
    <AppShell
      user={{ name: me.fullName, email: me.email }}
      companies={me.partnerRelationships.map((r) => ({
        partnerId: r.partnerId,
        name: r.organizationName,
      }))}
      pendingInvitations={invitations.length}
    >
      {children}
    </AppShell>
  );
}
