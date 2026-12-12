import "server-only";
import { isApiError } from "@reffo/api-client";
import { serverApi } from "@reffo/auth/server";
import type {
  AdminCollection,
  AdminOrganizationDetail,
  AdminOrganizationSummary,
  AdminOverview,
  AdminSettings,
  AdminUserDetail,
  AdminUserSummary,
  ApiSuccess,
  Me,
  PaginationMeta,
} from "@reffo/types";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

type Query = Record<string, string | number | undefined>;
export type Paginated<T> = ApiSuccess<T[], PaginationMeta>;

/**
 * Server-side reads through the API. 401 goes back to sign-in; unknown resources render
 * a 404.
 */
async function request<T>(path: string, query?: Query): Promise<T> {
  const api = await serverApi("admin");
  try {
    return await api.get<T>(path, { query });
  } catch (error) {
    if (isApiError(error) && error.status === 401) redirect("/sign-in");
    if (isApiError(error) && error.status === 404) notFound();
    throw error;
  }
}

const read = async <T>(path: string) => (await request<ApiSuccess<T>>(path)).data;

export const getMe = cache(() => read<Me>("me"));

export const getOverview = cache(() => read<AdminOverview>("admin/overview"));

export const listOrganizations = cache((page: number, search?: string, access?: string) =>
  request<Paginated<AdminOrganizationSummary>>("admin/organizations", {
    page,
    pageSize: 25,
    search: search || undefined,
    access: access || undefined,
  }),
);

export const getOrganization = cache((id: string) =>
  read<AdminOrganizationDetail>(`admin/organizations/${encodeURIComponent(id)}`),
);

export const listUsers = cache((page: number, search?: string) =>
  request<Paginated<AdminUserSummary>>("admin/users", {
    page,
    pageSize: 25,
    search: search || undefined,
  }),
);

export const getUser = cache((id: string) =>
  read<AdminUserDetail>(`admin/users/${encodeURIComponent(id)}`),
);

export const listCollections = cache((page: number, status?: string) =>
  request<Paginated<AdminCollection>>("admin/commission-collections", {
    page,
    pageSize: 25,
    status: status || undefined,
  }),
);

export const getSettings = cache(() => read<AdminSettings>("admin/settings"));
