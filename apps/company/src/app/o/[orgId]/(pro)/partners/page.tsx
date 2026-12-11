import { Avatar, Button, Card, EmptyState, Input } from "@reffo/ui";
import { Building2, ChevronLeft, ChevronRight, Search, Users } from "lucide-react";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import Link from "next/link";
import { getOrganization, listPartners } from "@/lib/api";
import { AddPartnerDialog } from "./add-partner-dialog";
import { PartnerStatusBadge } from "./partner-status";

export const metadata: Metadata = { title: "Partenaires" };

const PAGE_SIZE = 25;

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function PartnersPage({
  params,
  searchParams,
}: PageProps<"/o/[orgId]/partners">) {
  const { orgId } = await params;
  const query = await searchParams;
  const search = firstValue(query.q)?.trim().slice(0, 120) || undefined;
  const page = Math.max(1, Number.parseInt(firstValue(query.page) ?? "1", 10) || 1);

  const [organization, list, t, format] = await Promise.all([
    getOrganization(orgId),
    listPartners(orgId, { page, search, pageSize: PAGE_SIZE }),
    getTranslations("partners"),
    getFormatter(),
  ]);
  const canCreate =
    organization.permissions.includes("partners.create") &&
    organization.entitlements.access === "full";
  const { meta } = list;
  const base = `/o/${orgId}/partners`;
  const pageHref = (target: number) => {
    const qs = new URLSearchParams();
    if (search) qs.set("q", search);
    if (target > 1) qs.set("page", String(target));
    const s = qs.toString();
    return s ? `${base}?${s}` : base;
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("title")}</h1>
          <p className="text-fg-muted">{t("subtitle")}</p>
        </div>
        {canCreate && <AddPartnerDialog organizationId={orgId} />}
      </div>

      {(meta.total > 0 || search) && (
        <form role="search" action={base} className="flex gap-2">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              className="text-fg-subtle pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              type="search"
              name="q"
              defaultValue={search}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
              className="pl-10"
            />
          </div>
          <Button type="submit" variant="secondary">
            {t("search")}
          </Button>
        </form>
      )}

      {list.data.length === 0 ? (
        <Card>
          {search ? (
            <EmptyState
              icon={Search}
              title={t("noResults", { search })}
              action={
                <Button asChild variant="secondary">
                  <Link href={base}>{t("clearSearch")}</Link>
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Users}
              title={t("emptyTitle")}
              description={t("emptyDescription")}
              action={canCreate ? <AddPartnerDialog organizationId={orgId} /> : undefined}
            />
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <p className="text-fg-muted border-border border-b px-5 py-3 text-sm">
            {t("count", { count: meta.total })}
          </p>

          <table className="hidden w-full text-sm md:table">
            <thead>
              <tr className="text-fg-muted border-border border-b text-left text-xs font-medium">
                <th scope="col" className="px-5 py-3 font-medium">
                  {t("columns.name")}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {t("columns.contact")}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {t("columns.city")}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {t("columns.status")}
                </th>
                <th scope="col" className="px-5 py-3 text-right font-medium">
                  {t("columns.added")}
                </th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((partner) => (
                <tr
                  key={partner.id}
                  className="border-border hover:bg-surface-hover relative border-b last:border-0"
                >
                  <td className="px-5 py-3">
                    <Link
                      href={`${base}/${partner.id}`}
                      className="flex items-center gap-3 font-medium after:absolute after:inset-0"
                    >
                      <Avatar name={partner.displayName} size="sm" />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate">{partner.displayName}</span>
                        <span className="text-fg-muted flex items-center gap-1 text-xs font-normal">
                          {partner.kind === "company" && (
                            <Building2 className="size-3" aria-hidden="true" />
                          )}
                          {t(`kinds.${partner.kind}`)}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="text-fg-muted px-5 py-3">
                    <span className="flex flex-col">
                      <span className="truncate">{partner.email ?? "—"}</span>
                      {partner.phone && <span className="text-xs">{partner.phone}</span>}
                    </span>
                  </td>
                  <td className="text-fg-muted px-5 py-3">{partner.city ?? "—"}</td>
                  <td className="px-5 py-3">
                    <PartnerStatusBadge status={partner.status} />
                  </td>
                  <td className="text-fg-muted tabular px-5 py-3 text-right">
                    {format.dateTime(new Date(partner.createdAt), { dateStyle: "medium" })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-border divide-y md:hidden">
            {list.data.map((partner) => (
              <li key={partner.id}>
                <Link
                  href={`${base}/${partner.id}`}
                  className="hover:bg-surface-hover flex items-center gap-3 px-5 py-4"
                >
                  <Avatar name={partner.displayName} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{partner.displayName}</span>
                    <span className="text-fg-muted truncate text-sm">
                      {partner.email ?? t(`kinds.${partner.kind}`)}
                    </span>
                  </span>
                  <PartnerStatusBadge status={partner.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {meta.pageCount > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-2 text-sm">
          <span className="text-fg-muted">
            {t("pageOf", { page: meta.page, pageCount: meta.pageCount })}
          </span>
          <div className="flex gap-2">
            {meta.page > 1 && (
              <Button asChild variant="secondary" size="sm">
                <Link href={pageHref(meta.page - 1)}>
                  <ChevronLeft aria-hidden="true" />
                  {t("previous")}
                </Link>
              </Button>
            )}
            {meta.page < meta.pageCount && (
              <Button asChild variant="secondary" size="sm">
                <Link href={pageHref(meta.page + 1)}>
                  {t("next")}
                  <ChevronRight aria-hidden="true" />
                </Link>
              </Button>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
