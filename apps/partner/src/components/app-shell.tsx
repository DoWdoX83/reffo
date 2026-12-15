"use client";

import { UnreadMessagesBadge } from "@reffo/auth/messages";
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
import {
  BriefcaseBusiness,
  Building2,
  Home,
  LogOut,
  Menu,
  MessagesSquare,
  Send,
  Wallet,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { signOutAction } from "@/app/(auth)/actions";
import { type DealCompany, DealCompaniesProvider, NewDealButton } from "./new-deal-button";

type NavItem = {
  href: string;
  label: string;
  icon: typeof Home;
  exact?: boolean;
  /** Accessible label of the red notification dot, when shown. */
  alert?: string;
  badge?: ReactNode;
};

function AlertDot({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("bg-danger ring-surface size-2 shrink-0 rounded-full ring-2", className)}
    />
  );
}

export function AppShell({
  user,
  companies,
  pendingInvitations,
  notifications,
  children,
}: {
  user: { name: string | null; email: string };
  companies: DealCompany[];
  pendingInvitations: number;
  notifications?: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("partnerShell");
  const tCommon = useTranslations("common");
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const signOutForm = useRef<HTMLFormElement>(null);
  const companiesCount = companies.length;

  const nav: NavItem[] = [
    { href: "/", label: t("nav.home"), icon: Home, exact: true },
    { href: "/deals", label: t("nav.deals"), icon: BriefcaseBusiness },
    {
      href: "/companies",
      label: t("nav.companies"),
      icon: Building2,
      alert:
        pendingInvitations > 0 ? t("pendingInvitations", { count: pendingInvitations }) : undefined,
    },
    {
      href: "/messages",
      label: t("nav.messages"),
      icon: MessagesSquare,
      badge: <UnreadMessagesBadge />,
    },
    { href: "/payments", label: t("nav.payments"), icon: Wallet },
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
        {item.badge}
        {item.alert && (
          <>
            <AlertDot className="ml-auto" />
            <span className="sr-only">{item.alert}</span>
          </>
        )}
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
        <NewDealButton className="w-full">
          <Send aria-hidden="true" />
          {t("submitDeal")}
        </NewDealButton>
      )}
    </div>
  );

  return (
    <DealCompaniesProvider companies={companies}>
      <div className="flex h-dvh overflow-hidden print:block print:h-auto print:overflow-visible">
        <aside className="border-border bg-surface hidden w-60 shrink-0 overflow-hidden border-r lg:block print:hidden">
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

        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto print:overflow-visible">
          <header className="bg-background/90 sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 px-4 backdrop-blur lg:px-8 print:hidden">
            <IconButton
              label={
                pendingInvitations > 0
                  ? `${t("openMenu")} — ${t("pendingInvitations", { count: pendingInvitations })}`
                  : t("openMenu")
              }
              className="relative lg:hidden"
              onClick={() => setMobileOpen(true)}
            >
              <Menu />
              {pendingInvitations > 0 && <AlertDot className="absolute top-1.5 right-1.5" />}
            </IconButton>
            <Logo className="lg:hidden" />

            <div className="ml-auto flex items-center gap-2">
              {notifications}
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
    </DealCompaniesProvider>
  );
}
