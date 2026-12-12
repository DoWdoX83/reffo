import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AccessBadge, DataTable, FilterTabs, PageHeader, Pagination } from "@/components/page";
import { SearchForm } from "@/components/search-form";
import { getSettings, listOrganizations } from "@/lib/api";
import { date, pageParam, stringParam } from "@/lib/format";
import { InviteCompanyButton } from "./invite-company-button";

export const metadata: Metadata = { title: "Organisations" };

const ACCESS = ["full", "read_only", "suspended"] as const;

export default async function OrganizationsPage({ searchParams }: PageProps<"/organizations">) {
  const params = await searchParams;
  const page = pageParam(params.page);
  const search = stringParam(params.search)?.trim() || undefined;
  const access = ACCESS.find((a) => a === params.access);
  const [{ data, meta }, settings, t, ta] = await Promise.all([
    listOrganizations(page, search, access),
    getSettings(),
    getTranslations("admin.organizations"),
    getTranslations("admin.access"),
  ]);

  const href = (next: { page?: number; access?: string }) => {
    const q = new URLSearchParams();
    if (search) q.set("search", search);
    const a = "access" in next ? next.access : access;
    if (a) q.set("access", a);
    if (next.page && next.page > 1) q.set("page", String(next.page));
    const s = q.toString();
    return `/organizations${s ? `?${s}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={t("description", { count: meta.total })}
        actions={settings.myRole === "super_admin" && <InviteCompanyButton />}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchForm
          action="/organizations"
          defaultValue={search}
          placeholder={t("search")}
          keep={{ access }}
        />
        <FilterTabs
          label={t("filter")}
          current={access}
          href={(value) => href({ access: value })}
          options={[
            { value: undefined, label: t("all") },
            ...ACCESS.map((value) => ({ value, label: ta(value) })),
          ]}
        />
      </div>
      <DataTable
        empty={t("empty")}
        columns={[
          { label: t("columns.name") },
          { label: t("columns.owner") },
          { label: t("columns.access") },
          { label: t("columns.members"), align: "right" },
          { label: t("columns.partners"), align: "right" },
          { label: t("columns.deals"), align: "right" },
          { label: t("columns.createdAt") },
        ]}
        rows={data.map((org) => ({
          key: org.id,
          href: `/organizations/${org.id}`,
          cells: [
            <span key="n" className="flex flex-col">
              {org.name}
              <span className="text-fg-muted text-xs font-normal">{org.slug}</span>
            </span>,
            <span key="o" className="text-fg-muted">
              {org.ownerEmail ?? "—"}
            </span>,
            <span key="a" className="flex flex-col items-start gap-1">
              <AccessBadge access={org.access} />
              <span className="text-fg-muted text-xs">
                {t.has(`reasons.${org.reason}`) ? t(`reasons.${org.reason}`) : org.reason}
              </span>
            </span>,
            org.members,
            org.partners,
            org.deals,
            date(org.createdAt),
          ],
        }))}
      />
      <Pagination meta={meta} href={(p) => href({ page: p })} />
    </div>
  );
}
