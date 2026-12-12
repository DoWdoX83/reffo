"use client";

import {
  Avatar,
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
import { BriefcaseBusiness, Building2, Home, LogOut, Menu, Send, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { signOutAction } from "@/app/(auth)/actions";

type NavItem = { href: string; label: string; icon: typeof Home; exact?: boolean };

export function AppShell({
  user,
  companiesCount,
  children,
}: {
  user: { name: string | null; email: string };
  companiesCount: number;
  children: ReactNode;
}) {
  const t = useTranslations("partnerShell");
  const tCommon = useTranslations("common");
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const signOutForm = useRef<HTMLFormElement>(null);

  const nav: NavItem[] = [
    { href: "/", label: t("nav.home"), icon: Home, exact: true },
    { href: "/deals", label: t("nav.deals"), icon: BriefcaseBusiness },
    { href: "/companies", label: t("nav.companies"), icon: Building2 },
  ];

  const isActive = (item: NavItem) =>
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const navLink = (item: NavItem) => {
    const active = isActive(item) && pathname !== "/deals/new";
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
  };

  const sidebar = (
    <div className="flex h-full flex-col gap-6 px-4 py-5">
      <Link href="/" className="flex h-10 items-center px-2">
        <Logo />
      </Link>

      <div className="rounded-card border-border bg-surface shadow-card flex flex-col gap-0.5 border px-4 py-3 text-sm">
        <span className="font-semibold">{t("space")}</span>
        <span className="text-fg-muted text-xs">{t("companies", { count: companiesCount })}</span>
      </div>

      <nav className="mt-2 flex flex-1 flex-col gap-1" aria-label="Navigation principale">
        {nav.map(navLink)}
      </nav>

      {companiesCount > 0 && (
        <Link
          href="/deals/new"
          className={cn(
            "rounded-control bg-primary text-on-primary flex h-10 items-center justify-center gap-2 px-3 text-sm font-medium transition-opacity hover:opacity-90",
          )}
        >
          <Send className="size-4" aria-hidden="true" />
          {t("submitDeal")}
        </Link>
      )}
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
          <aside
            className="bg-surface shadow-overlay relative h-full w-72"
            onClickCapture={(e) => {
              if ((e.target as HTMLElement).closest("a")) setMobileOpen(false);
            }}
          >
            <IconButton
              label={t("collapse")}
              className="bg-surface absolute top-5 -right-12"
              onClick={() => setMobileOpen(false)}
            >
              <X />
            </IconButton>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <header className="bg-background/90 sticky top-0 z-30 flex h-16 items-center gap-2 px-4 backdrop-blur lg:px-8">
          <IconButton
            label={t("openMenu")}
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
          >
            <Menu />
          </IconButton>
          <Logo className="lg:hidden" />

          <div className="ml-auto flex items-center gap-2">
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
