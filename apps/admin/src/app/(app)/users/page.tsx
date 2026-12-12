import { Badge } from "@reffo/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DataTable, PageHeader, Pagination } from "@/components/page";
import { SearchForm } from "@/components/search-form";
import { listUsers } from "@/lib/api";
import { date, dateTime, pageParam, stringParam } from "@/lib/format";

export const metadata: Metadata = { title: "Utilisateurs" };

export default async function UsersPage({ searchParams }: PageProps<"/users">) {
  const params = await searchParams;
  const page = pageParam(params.page);
  const search = stringParam(params.search)?.trim() || undefined;
  const [{ data, meta }, t] = await Promise.all([
    listUsers(page, search),
    getTranslations("admin.users"),
  ]);

  const href = (p: number) => {
    const q = new URLSearchParams();
    if (search) q.set("search", search);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return `/users${s ? `?${s}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("description", { count: meta.total })} />
      <SearchForm action="/users" defaultValue={search} placeholder={t("search")} />
      <DataTable
        empty={t("empty")}
        columns={[
          { label: t("columns.user") },
          { label: t("columns.organizations"), align: "right" },
          { label: t("columns.partners"), align: "right" },
          { label: t("columns.lastSignIn") },
          { label: t("columns.createdAt") },
        ]}
        rows={data.map((u) => ({
          key: u.id,
          href: `/users/${u.id}`,
          cells: [
            <span key="u" className="flex flex-col">
              <span className="flex items-center gap-2">
                {u.fullName ?? u.email}
                {u.adminRole && <Badge tone="accent">{t(`roles.${u.adminRole}`)}</Badge>}
                {!u.emailConfirmedAt && <Badge tone="warning">{t("unconfirmed")}</Badge>}
              </span>
              {u.fullName && <span className="text-fg-muted text-xs font-normal">{u.email}</span>}
            </span>,
            u.organizations,
            u.partnerRelationships,
            dateTime(u.lastSignInAt),
            date(u.createdAt),
          ],
        }))}
      />
      <Pagination meta={meta} href={href} />
    </div>
  );
}
