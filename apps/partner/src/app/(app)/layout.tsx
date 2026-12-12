import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { getMe } from "@/lib/api";

export default async function PartnerLayout({ children }: { children: ReactNode }) {
  const me = await getMe();
  return (
    <AppShell
      user={{ name: me.fullName, email: me.email }}
      companiesCount={me.partnerRelationships.length}
    >
      {children}
    </AppShell>
  );
}
