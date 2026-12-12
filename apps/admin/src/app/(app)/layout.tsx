import { AuthHeading, AuthShell } from "@reffo/auth/ui";
import { Button } from "@reffo/ui";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { getMe, getSettings } from "@/lib/api";
import { signOutAction } from "../(auth)/actions";

/** Platform admins only (re-checked by the API). */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const me = await getMe();

  if (!me.isPlatformAdmin) {
    const t = await getTranslations("admin.denied");
    return (
      <AuthShell>
        <AuthHeading title={t("title")} subtitle={t("description", { email: me.email })} />
        <form action={signOutAction}>
          <Button type="submit" block>
            {t("signOut")}
          </Button>
        </form>
      </AuthShell>
    );
  }

  const settings = await getSettings();
  return (
    <AppShell user={{ name: me.fullName, email: me.email }} role={settings.myRole}>
      {children}
    </AppShell>
  );
}
