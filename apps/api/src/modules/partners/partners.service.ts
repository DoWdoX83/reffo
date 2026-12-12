import "server-only";
import type { PaginationMeta, PartnerDetail, PartnerSummary } from "@reffo/types";
import type { CreatePartnerInput, ListPartnersQuery } from "@reffo/validation";
import { createPartnerSchema, uuidSchema } from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import { pageRange, paginationMeta } from "@/lib/http/response";
import type { AuthedContext } from "@/lib/http/route";
import { requirePermission, requireWrite } from "@/modules/organizations/organizations.policy";
import { toPartnerDetail, toPartnerSummary } from "./partners.mapper";
import { partnersRepository as repo } from "./partners.repository";

export const partnersService = {
  async list(
    ctx: AuthedContext,
    organizationId: string,
    query: ListPartnersQuery,
  ): Promise<{ items: PartnerSummary[]; meta: PaginationMeta }> {
    const access = await requirePermission(ctx, organizationId, "partners.read");
    const { data, error, count } = await repo.list(ctx.db, access.organizationId, {
      search: query.search,
      status: query.status,
      range: pageRange(query.page, query.pageSize),
    });
    if (error) throw error;
    return {
      items: (data ?? []).map(toPartnerSummary),
      meta: paginationMeta(query.page, query.pageSize, count ?? 0),
    };
  },

  async get(
    ctx: AuthedContext,
    organizationId: string,
    rawPartnerId: string,
  ): Promise<PartnerDetail> {
    const access = await requirePermission(ctx, organizationId, "partners.read");
    const partnerId = uuidSchema.safeParse(rawPartnerId);
    if (!partnerId.success) throw new AppError("NOT_FOUND");
    const [{ data, error }, deals] = await Promise.all([
      repo.findById(ctx.db, access.organizationId, partnerId.data),
      ctx.db
        .from("deals")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", access.organizationId)
        .eq("partner_id", partnerId.data),
    ]);
    if (error) throw error;
    if (deals.error) throw deals.error;
    if (!data) throw new AppError("NOT_FOUND");
    return toPartnerDetail(data, deals.count ?? 0);
  },

  /** Deletes a partner without deals (the database refuses otherwise). */
  async remove(ctx: AuthedContext, organizationId: string, rawPartnerId: string): Promise<void> {
    const access = await requirePermission(ctx, organizationId, "partners.archive");
    const partnerId = uuidSchema.safeParse(rawPartnerId);
    if (!partnerId.success) throw new AppError("NOT_FOUND");
    const { data, error } = await repo.findById(ctx.db, access.organizationId, partnerId.data);
    if (error) throw error;
    if (!data) throw new AppError("NOT_FOUND");
    const deleted = await ctx.db.rpc("delete_partner", { p_partner_id: partnerId.data });
    if (deleted.error?.message.includes("has deals")) {
      throw new AppError(
        "INVALID_STATE",
        "Ce partenaire a des affaires : il ne peut pas être supprimé.",
      );
    }
    if (deleted.error?.message.includes("signed contract")) {
      throw new AppError(
        "INVALID_STATE",
        "Ce partenaire a signé son contrat : il ne peut pas être supprimé.",
      );
    }
    if (deleted.error) throw deleted.error;
  },

  /** Partners are created active: the relationship exists before any invitation. */
  async create(
    ctx: AuthedContext,
    organizationId: string,
    rawInput: CreatePartnerInput,
  ): Promise<PartnerDetail> {
    const access = await requireWrite(ctx, organizationId, "partners.create");
    const input = createPartnerSchema.parse(rawInput);
    const { data, error } = await repo.insert(ctx.db, {
      organization_id: access.organizationId,
      kind: input.kind,
      company_name: input.kind === "company" ? input.companyName : null,
      registration_number: input.kind === "company" ? input.registrationNumber : null,
      first_name: input.firstName ?? null,
      last_name: input.lastName ?? null,
      email: input.email ?? null,
      phone: input.phone ?? null,
      city: input.city ?? null,
      country: input.country ?? null,
      status: "active",
      partnership_started_on: new Date().toISOString().slice(0, 10),
      created_by: ctx.user.id,
    });
    if (error?.code === "23505") {
      throw new AppError("CONFLICT", "Un partenaire utilise déjà cette adresse e-mail.", [
        { path: "email", message: "Un partenaire utilise déjà cette adresse e-mail." },
      ]);
    }
    if (error) throw error;

    const audit = await repo.audit(ctx.db, access.organizationId, "partner.created", data.id, {
      kind: input.kind,
    });
    if (audit.error) ctx.log.warn("audit.failed", { action: "partner.created" });
    return toPartnerDetail(data);
  },
};
