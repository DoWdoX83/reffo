import "server-only";
import { env } from "@/config/env";
import { AppError } from "@/errors/app-error";
import { publicRoute } from "@/lib/http/route";
import { meRepository } from "@/modules/me/me.repository";
import { createUserClient } from "@reffo/database";
import { databaseConfig } from "@/config/env";
import { buildOpenApiDocument } from "./openapi.document";

/**
 * The specification is public outside production. In production it is reserved to
 * reffo platform administrators.
 */
export const getOpenApi = publicRoute(async (ctx) => {
  if (env().REFFO_ENV === "production") {
    if (!ctx.user) throw new AppError("UNAUTHENTICATED");
    const db = createUserClient(databaseConfig(), ctx.user.accessToken, ctx.requestId);
    const admin = await meRepository.isPlatformAdmin(db, ctx.user.id);
    if (!admin.data) throw new AppError("FORBIDDEN");
  }
  const origin = new URL(ctx.request.url).origin;
  return { status: 200, body: buildOpenApiDocument(origin) };
});
