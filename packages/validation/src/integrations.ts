import { z } from "zod";

/** Deal data available to the CRM payload (what the partner filled in, plus context). */
export const CRM_FIELD_SOURCES = [
  "deal.id",
  "deal.reference",
  "deal.title",
  "deal.description",
  "deal.type",
  "deal.estimatedAmount",
  "deal.currency",
  "deal.createdAt",
  "deal.url",
  "prospect.name",
  "prospect.company",
  "prospect.email",
  "prospect.phone",
  "partner.id",
  "partner.name",
  "partner.email",
  "partner.phone",
  "organization.name",
] as const;
export type CrmFieldSource = (typeof CRM_FIELD_SOURCES)[number];

export const MAX_CRM_FIELDS = 50;

/** Dot notation builds nested objects: `contact.email` → `{ contact: { email } }`. */
const KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_-]*(\.[A-Za-z_][A-Za-z0-9_-]*)*$/;

export const crmFieldMappingSchema = z.object({
  source: z.enum(CRM_FIELD_SOURCES, { message: "Champ source invalide." }),
  key: z
    .string()
    .trim()
    .min(1, { message: "Nom du champ requis." })
    .max(100, { message: "100 caractères maximum." })
    .regex(KEY_PATTERN, {
      message: "Lettres, chiffres, _ et - uniquement ; utilisez « . » pour imbriquer.",
    }),
});
export type CrmFieldMappingInput = z.input<typeof crmFieldMappingSchema>;

const mappingListSchema = z
  .array(crmFieldMappingSchema)
  .max(MAX_CRM_FIELDS, { message: `${MAX_CRM_FIELDS} champs maximum.` })
  .superRefine((fields, ctx) => {
    const keys = fields.map((f) => f.key);
    keys.forEach((key, index) => {
      const clash = keys.findIndex(
        (other, j) =>
          j !== index &&
          (other === key || other.startsWith(`${key}.`) || key.startsWith(`${other}.`)),
      );
      if (clash !== -1 && clash < index) {
        ctx.addIssue({
          code: "custom",
          path: [index, "key"],
          message:
            keys[clash] === key
              ? "Ce nom de champ est déjà utilisé."
              : `Conflit avec « ${keys[clash]} ».`,
        });
      }
    });
  });

/** Builds the JSON sent to the CRM; `contact.email` → `{ contact: { email } }`. */
export function buildCrmPayload(
  mapping: { source: string; key: string }[],
  values: Partial<Record<CrmFieldSource, string | number | null>>,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const { source, key } of mapping) {
    const parts = key.split(".");
    let node = payload;
    for (const part of parts.slice(0, -1)) {
      const next = node[part];
      node = (next && typeof next === "object" ? next : (node[part] = {})) as Record<
        string,
        unknown
      >;
    }
    node[parts[parts.length - 1]!] = values[source as CrmFieldSource] ?? null;
  }
  return payload;
}

export const crmEndpointUrlSchema = z
  .url({ protocol: /^https?$/, message: "URL invalide (http:// ou https://)." })
  .max(2048);

export const crmIntegrationSchema = z
  .object({
    enabled: z.boolean(),
    endpointUrl: crmEndpointUrlSchema,
    /** Omitted: keep the stored token. */
    token: z
      .string()
      .trim()
      .min(8, { message: "Le jeton doit contenir au moins 8 caractères." })
      .max(4096)
      .regex(/^[\x21-\x7E]+$/, { message: "Le jeton ne doit pas contenir d'espaces." })
      .optional(),
    removeToken: z.boolean().optional(),
    fieldMapping: mappingListSchema,
  })
  .refine((v) => !(v.token && v.removeToken), {
    path: ["token"],
    message: "Choisissez entre remplacer et supprimer le jeton.",
  })
  .refine((v) => !v.enabled || v.fieldMapping.length > 0, {
    path: ["fieldMapping"],
    message: "Ajoutez au moins un champ avant d'activer l'envoi.",
  });
export type CrmIntegrationInput = z.input<typeof crmIntegrationSchema>;
