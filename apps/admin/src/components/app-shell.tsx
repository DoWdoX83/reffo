"use client";

import {
  Avatar,
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  Logo,
  cn,
} from "@reffo/ui";
import type { AdminRole } from "@reffo/types";
import {
  Building2,
  LayoutDashboard,
  Landmark,
  LogOut,
  Menu,
  Radar,
  Settings,
  Users,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { signOutAction } from "@/app/(auth)/actions";

export function AppShell({
  user,
  role,
  children,
}: {
  user: { name: string | null; email: string };
  role: AdminRole;
  children: ReactNode;
}) {
  const t = useTranslations("admin.shell");
  const tCommon = useTranslations("common");
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const signOutForm = useRef<HTMLFormElement>(null);

  const nav = [
    { href: "/", label: t("nav.overview"), icon: LayoutDashboard, exact: true },
    { href: "/organizations", label: t("nav.organizations"), icon: Building2 },
    { href: "/users", label: t("nav.users"), icon: Users },
    { href: "/collections", label: t("nav.collections"), icon: Landmark },
    { href: "/prospecting", label: t("nav.prospecting"), icon: Radar },
    { href: "/settings", label: t("nav.settings"), icon: Settings },
  ];

  const sidebar = (
    <div className="flex h-full flex-col gap-6 px-4 py-5">
      <Link href="/" className="flex h-10 items-center gap-2 px-2">
        <Logo />
        <Badge tone="accent">{t("badge")}</Badge>
      </Link>
      <nav className="mt-2 flex flex-1 flex-col gap-1" aria-label={t("navLabel")}>
        {nav.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-control flex h-10 items-center gap-3 px-3 text-sm font-medium transition-colors",
                active ? "bg-primary-soft text-primary-fg-soft" : "text-fg hover:bg-surface-muted",
              )}
            >
              <item.icon
                className={cn("size-[18px] shrink-0", !active && "text-fg-muted")}
                aria-hidden="true"
              />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <p className="text-fg-muted px-2 text-xs">{t(`roles.${role}`)}</p>
    </div>
  );

  return (
    <div className="flex h-dvh overflow-hidden">
      <aside className="border-border bg-surface hidden w-60 shrink-0 overflow-hidden border-r lg:block">
        {sidebar}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label={t("collapse")}
            className="bg-fg/40 animate-fade-in absolute inset-0"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative h-full w-72 max-w-[calc(100vw-3.5rem)]">
            <aside
              className="bg-surface shadow-overlay h-full overflow-y-auto overscroll-contain"
              onClickCapture={(e) => {
                if ((e.target as HTMLElement).closest("a")) setMobileOpen(false);
              }}
            >
              {sidebar}
            </aside>
            <IconButton
              label={t("collapse")}
              className="bg-surface absolute top-5 -right-12"
              onClick={() => setMobileOpen(false)}
            >
              <X />
            </IconButton>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <header className="bg-background/90 sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 px-4 backdrop-blur lg:px-8">
          <IconButton
            label={t("openMenu")}
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
          >
            <Menu />
          </IconButton>
          <Logo className="lg:hidden" />
          <div className="ml-auto">
            <DropdownMenu>
              <DropdownMenuTrigger
                className="rounded-full"
                aria-label={t("account")}
                title={user.name ?? user.email}
              >
                <Avatar name={user.name ?? user.email} />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="flex flex-col gap-0.5 font-normal">
                  <span className="text-fg truncate font-medium">{user.name ?? user.email}</span>
                  {user.name && <span className="text-fg-muted truncate">{user.email}</span>}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => signOutForm.current?.requestSubmit()}>
                  <LogOut aria-hidden="true" />
                  {tCommon("signOut")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <form ref={signOutForm} action={signOutAction} hidden />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-2 pb-8 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
