import "server-only";
import { createServiceClient, type DbClient } from "@reffo/database";
import type { Tables } from "@reffo/database/types";
import type { FileLink, PartnerBankAccount } from "@reffo/types";
import { BANK_DOCUMENT_MAX_BYTES, BANK_DOCUMENT_TYPES, uuidSchema } from "@reffo/validation";
import { databaseConfig } from "@/config/env";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";

const BUCKET = "partner-bank-documents";
/** Multipart overhead on top of the file itself. */
const FORM_OVERHEAD_BYTES = 64 * 1024;
const LINK_TTL_SECONDS = 60;

type Row = Tables<"partner_bank_accounts">;
type DocumentType = (typeof BANK_DOCUMENT_TYPES)[number];

let client: DbClient | undefined;
const service = () => (client ??= createServiceClient(databaseConfig()));

function toBankAccount(row: { document_name: string; updated_at: string }): PartnerBankAccount {
  return {
    documentName: row.document_name,
    updatedAt: row.updated_at,
  };
}

/** Detects the real file type from its first bytes (the declared type is not trusted). */
function sniff(bytes: Uint8Array): DocumentType | null {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (starts(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  return null;
}

const EXTENSIONS: Record<DocumentType, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
};

function safeFileName(name: string, type: DocumentType) {
  const cleaned = name
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f/\\]/g, "")
    .trim()
    .slice(0, 200);
  return cleaned || `rib.${EXTENSIONS[type]}`;
}

function fieldError(path: string, message: string) {
  return new AppError("VALIDATION_ERROR", undefined, [{ path, code: "invalid", message }]);
}

async function signedLink(path: string, fileName: string): Promise<FileLink> {
  const { data, error } = await service()
    .storage.from(BUCKET)
    .createSignedUrl(path, LINK_TTL_SECONDS, { download: fileName });
  if (error || !data) throw new AppError("NOT_FOUND");
  return { url: data.signedUrl };
}

async function loadOwn(userId: string): Promise<Row | null> {
  const { data, error } = await service()
    .from("partner_bank_accounts")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

type CompanyRow = {
  document_path: string;
  document_name: string;
  updated_at: string;
};

async function companyRow(ctx: AuthedContext, rawOrgId: string, rawPartnerId: string) {
  const orgId = uuidSchema.safeParse(rawOrgId);
  const partnerId = uuidSchema.safeParse(rawPartnerId);
  if (!orgId.success || !partnerId.success) throw new AppError("NOT_FOUND");
  const { data, error } = await ctx.db.rpc("partner_bank_account", {
    p_organization_id: orgId.data,
    p_partner_id: partnerId.data,
  });
  if (error) throw error;
  return data as CompanyRow | null;
}

export const bankAccountsService = {
  async getOwn(ctx: AuthedContext): Promise<PartnerBankAccount | null> {
    const row = await loadOwn(ctx.user.id);
    return row ? toBankAccount(row) : null;
  },

  /** Saves (or replaces) the partner's RIB document. */
  async save(ctx: AuthedContext): Promise<PartnerBankAccount> {
    const { data: relationships, error: relError } = await ctx.db.rpc("my_partner_relationships");
    if (relError) throw relError;
    if (!relationships?.length) throw new AppError("FORBIDDEN");

    const form = await ctx.formData(BANK_DOCUMENT_MAX_BYTES + FORM_OVERHEAD_BYTES);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      throw fieldError("file", "Ajoutez votre RIB (PDF ou image).");
    }
    if (file.size > BANK_DOCUMENT_MAX_BYTES) {
      throw fieldError("file", "Le fichier ne doit pas dépasser 5 Mo.");
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniff(bytes);
    if (!type) throw fieldError("file", "Le RIB doit être un PDF, un PNG ou un JPEG.");

    const existing = await loadOwn(ctx.user.id);
    const path = `${ctx.user.id}/${crypto.randomUUID()}.${EXTENSIONS[type]}`;
    const upload = await service()
      .storage.from(BUCKET)
      .upload(path, bytes, { contentType: type, upsert: false });
    if (upload.error) {
      ctx.log.error("storage.upload_failed", { bucket: BUCKET, message: upload.error.message });
      throw new AppError("SERVICE_UNAVAILABLE");
    }

    const { data, error } = await service()
      .from("partner_bank_accounts")
      .upsert(
        {
          user_id: ctx.user.id,
          document_path: path,
          document_name: safeFileName(file.name, type),
          document_mime: type,
          document_size: bytes.length,
        },
        { onConflict: "user_id" },
      )
      .select("*")
      .single();
    if (error) {
      await service().storage.from(BUCKET).remove([path]);
      throw error;
    }
    if (existing) await service().storage.from(BUCKET).remove([existing.document_path]);
    ctx.log.info("bank_account.saved", { replaced: Boolean(existing) });
    return toBankAccount(data);
  },

  async ownDocument(ctx: AuthedContext): Promise<FileLink> {
    const row = await loadOwn(ctx.user.id);
    if (!row) throw new AppError("NOT_FOUND");
    return signedLink(row.document_path, row.document_name);
  },

  /** RIB of an organization's partner (null when missing, not off-platform or not allowed). */
  async getForCompany(
    ctx: AuthedContext,
    orgId: string,
    partnerId: string,
  ): Promise<PartnerBankAccount | null> {
    const row = await companyRow(ctx, orgId, partnerId);
    return row ? toBankAccount(row) : null;
  },

  async companyDocument(ctx: AuthedContext, orgId: string, partnerId: string): Promise<FileLink> {
    const row = await companyRow(ctx, orgId, partnerId);
    if (!row) throw new AppError("NOT_FOUND");
    return signedLink(row.document_path, row.document_name);
  },
};
