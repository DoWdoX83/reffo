"use client";

import { UnreadMessagesBadge } from "@reffo/auth/messages";
import type { OrganizationSummary } from "@reffo/types";
import {
  Avatar,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  Input,
  Logo,
  cn,
} from "@reffo/ui";
import {
  BriefcaseBusiness,
  ChartColumn,
  Check,
  ChevronDown,
  Coins,
  CreditCard,
  Home,
  LogOut,
  Menu,
  MessagesSquare,
  Plug,
  Plus,
  Receipt,
  Search,
  Settings,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { signOutAction } from "@/app/(auth)/actions";

type NavItem = {
  href: string;
  label: string;
  icon: typeof Home;
  exact?: boolean;
  /** Still reachable in read-only, to settle pending commissions and talk to partners. */
  settle?: boolean;
  badge?: ReactNode;
};

export function AppShell({
  organization,
  organizations,
  user,
  locked,
  settleOpen = false,
  canMessage = false,
  canManageIntegrations = false,
  canViewTeam = false,
  banner,
  notifications,
  children,
}: {
  organization: { id: string; name: string };
  /** Shows the CRM integration page (settings.manage). */
  canManageIntegrations?: boolean;
  /** Shows the team page (members.read). */
  canViewTeam?: boolean;
  /** No active subscription: only the home page is reachable. */
  locked: boolean;
  /** Read-only organization: payments and messages stay reachable. */
  settleOpen?: boolean;
  /** Shows the messaging page (messages.access). */
  canMessage?: boolean;
  organizations: OrganizationSummary[];
  user: { name: string | null; email: string };
  banner?: ReactNode;
  notifications?: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("shell");
  const tCommon = useTranslations("common");
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const signOutForm = useRef<HTMLFormElement>(null);
  const base = `/o/${organization.id}`;

  const nav: NavItem[] = [
    { href: base, label: t("nav.home"), icon: Home, exact: true },
    { href: `${base}/deals`, label: t("nav.deals"), icon: BriefcaseBusiness },
    { href: `${base}/partners`, label: t("nav.partners"), icon: Users },
    ...(canMessage
      ? [
          {
            href: `${base}/messages`,
            label: t("nav.messages"),
            icon: MessagesSquare,
            settle: true,
            badge: <UnreadMessagesBadge />,
          },
        ]
      : []),
    { href: `${base}/commissions`, label: t("nav.commissions"), icon: Coins },
    { href: `${base}/payments`, label: t("nav.payments"), icon: CreditCard, settle: true },
    { href: `${base}/analytics`, label: t("nav.analytics"), icon: ChartColumn },
  ];
  const settings: NavItem = {
    href: `${base}/settings`,
    label: t("nav.settings"),
    icon: Settings,
  };
  const integrations: NavItem = {
    href: `${base}/integrations`,
    label: t("nav.integrations"),
    icon: Plug,
  };
  const team: NavItem = {
    href: `${base}/team`,
    label: t("nav.team"),
    icon: UsersRound,
  };

  const isActive = (item: NavItem) =>
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const navLink = (item: NavItem) => {
    if (locked && !item.exact && !(settleOpen && item.settle)) {
      return (
        <span
          key={item.href}
          aria-disabled="true"
          title={t("proOnly")}
          className="rounded-control text-fg-subtle flex h-10 cursor-not-allowed items-center gap-3 px-3 text-sm font-medium"
        >
          <item.icon className="size-[18px] shrink-0" aria-hidden="true" />
          <span className="flex-1">{item.label}</span>
          <span className="rounded-pill bg-primary-soft text-primary-fg-soft px-2 py-0.5 text-[11px] font-semibold">
            Pro
          </span>
        </span>
      );
    }
    const active = isActive(item);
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
      </Link>
    );
  };

  const sidebar = (
    <div className="flex h-full flex-col gap-6 px-4 py-5">
      <Link href={base} className="flex h-10 items-center px-2">
        <Logo />
      </Link>

      <DropdownMenu>
        <DropdownMenuTrigger
          className="rounded-card border-border bg-surface shadow-card hover:bg-surface-hover flex h-12 items-center gap-2 border px-4 text-left text-sm"
          aria-label={t("switchOrganization")}
        >
          <span className="min-w-0 flex-1 truncate font-semibold">{organization.name}</span>
          <ChevronDown className="text-fg-muted size-4" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>{t("organization")}</DropdownMenuLabel>
          {organizations.map((o) => (
            <DropdownMenuItem key={o.id} asChild>
              <Link href={`/o/${o.id}`}>
                <span className="min-w-0 flex-1 truncate">{o.name}</span>
                {o.id === organization.id && <Check aria-hidden="true" />}
              </Link>
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem asChild>
            <Link href="/onboarding">
              <Plus aria-hidden="true" />
              {t("newOrganization")}
            </Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <nav className="mt-2 flex flex-1 flex-col gap-1" aria-label="Navigation principale">
        {nav.map(navLink)}
      </nav>

      <nav aria-label="Navigation secondaire" className="flex flex-col gap-1">
        {canViewTeam && navLink(team)}
        {canManageIntegrations && navLink(integrations)}
        {navLink(settings)}
      </nav>
    </div>
  );

  return (
    <div className="flex h-dvh flex-col overflow-hidden print:block print:h-auto print:overflow-visible">
      {banner && <div className="shrink-0 print:hidden">{banner}</div>}
      <div className="flex min-h-0 flex-1 print:block">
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
              label={t("openMenu")}
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
            >
              <Menu />
            </IconButton>
            <Logo className="lg:hidden" />

            <div className="ml-auto flex items-center gap-2">
              {locked ? null : searchOpen ? (
                <form
                  role="search"
                  action={`${base}/partners`}
                  className="max-sm:bg-background relative z-10 max-sm:absolute max-sm:inset-0 max-sm:flex max-sm:items-center max-sm:px-4"
                >
                  <Search
                    className="text-fg-subtle pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 max-sm:left-7"
                    aria-hidden="true"
                  />
                  <Input
                    name="q"
                    type="search"
                    autoFocus
                    placeholder={t("searchPlaceholder")}
                    aria-label={t("searchPlaceholder")}
                    className="w-full pl-9 sm:w-72"
                    onBlur={(e) => {
                      if (!e.currentTarget.value) setSearchOpen(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setSearchOpen(false);
                    }}
                  />
                </form>
              ) : (
                <IconButton label={t("search")} onClick={() => setSearchOpen(true)}>
                  <Search />
                </IconButton>
              )}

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
                  <DropdownMenuItem asChild>
                    <Link href={`${base}/billing`}>
                      <Receipt aria-hidden="true" />
                      {t("nav.billing")}
                    </Link>
                  </DropdownMenuItem>
                  {!locked && (
                    <DropdownMenuItem asChild>
                      <Link href={`${base}/settings`}>
                        <Settings aria-hidden="true" />
                        {t("nav.settings")}
                      </Link>
                    </DropdownMenuItem>
                  )}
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
    </div>
  );
}
