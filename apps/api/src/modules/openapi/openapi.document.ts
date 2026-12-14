import "server-only";
import {
  createOrganizationSchema,
  createPartnerSchema,
  crmIntegrationSchema,
  listPartnersQuerySchema,
  updateOrganizationSchema,
  updateProfileSchema,
} from "@reffo/validation";
import { z } from "zod";

const json = (schema: z.ZodType) =>
  z.toJSONSchema(schema, { target: "draft-2020-12", io: "input" });

const errorResponse = { $ref: "#/components/responses/Error" };
const standardErrors = {
  "401": errorResponse,
  "403": errorResponse,
  "404": errorResponse,
  "422": errorResponse,
  "429": errorResponse,
};

/**
 * OpenAPI 3.1 description of the implemented /v1 endpoints. Request schemas are derived
 * from the same Zod schemas the API validates with, so documentation cannot drift.
 * Each endpoint lists the permission it requires (x-reffo-permission).
 */
export function buildOpenApiDocument(serverUrl: string) {
  return {
    openapi: "3.1.0",
    info: {
      title: "Reffo API",
      version: "1.0.0",
      description:
        "API REST de Reffo. Toutes les réponses suivent l'enveloppe { data, meta } ; les erreurs { error: { code, message, details, requestId } }.",
    },
    servers: [{ url: serverUrl }],
    security: [{ bearerAuth: [] }],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT (Supabase access token)" },
      },
      responses: {
        Error: {
          description: "Erreur normalisée",
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["error"],
                properties: {
                  error: {
                    type: "object",
                    required: ["code", "message", "details", "requestId"],
                    properties: {
                      code: { type: "string" },
                      message: { type: "string" },
                      details: { type: "array", items: { type: "object" } },
                      requestId: { type: "string" },
                    },
                  },
                },
              },
            },
          },
        },
      },
      parameters: {
        orgId: {
          name: "orgId",
          in: "path",
          required: true,
          schema: { type: "string", format: "uuid" },
        },
      },
    },
    paths: {
      "/v1/health": {
        get: {
          summary: "État du service",
          security: [],
          responses: { "200": { description: "OK" }, "503": { description: "Dégradé" } },
        },
      },
      "/v1/me": {
        get: {
          summary: "Utilisateur courant, organisations et partenariats",
          responses: { "200": { description: "OK" }, ...standardErrors },
        },
        patch: {
          summary: "Mettre à jour son profil",
          requestBody: {
            required: true,
            content: { "application/json": { schema: json(updateProfileSchema) } },
          },
          responses: { "200": { description: "OK" }, ...standardErrors },
        },
      },
      "/v1/organizations": {
        get: {
          summary: "Organisations dont je suis membre",
          responses: { "200": { description: "OK" }, ...standardErrors },
        },
        post: {
          summary: "Créer une organisation (je deviens propriétaire, essai de 14 jours)",
          requestBody: {
            required: true,
            content: { "application/json": { schema: json(createOrganizationSchema) } },
          },
          responses: { "201": { description: "Créée" }, "409": errorResponse, ...standardErrors },
        },
      },
      "/v1/organizations/{orgId}": {
        parameters: [{ $ref: "#/components/parameters/orgId" }],
        get: {
          summary: "Détail d'une organisation, mes permissions et droits d'abonnement",
          "x-reffo-permission": "membre de l'organisation",
          responses: { "200": { description: "OK" }, ...standardErrors },
        },
        patch: {
          summary: "Modifier l'organisation",
          "x-reffo-permission": "organization.update",
          requestBody: {
            required: true,
            content: { "application/json": { schema: json(updateOrganizationSchema) } },
          },
          responses: { "200": { description: "OK" }, ...standardErrors },
        },
      },
      "/v1/organizations/{orgId}/partners": {
        parameters: [{ $ref: "#/components/parameters/orgId" }],
        get: {
          summary: "Lister les partenaires (paginé, recherche par nom ou e-mail)",
          "x-reffo-permission": "partners.read",
          parameters: queryParameters(listPartnersQuerySchema),
          responses: { "200": { description: "OK" }, ...standardErrors },
        },
        post: {
          summary: "Ajouter un partenaire (personne ou société), actif immédiatement",
          "x-reffo-permission": "partners.create",
          requestBody: {
            required: true,
            content: { "application/json": { schema: json(createPartnerSchema) } },
          },
          responses: { "201": { description: "Créé" }, "409": errorResponse, ...standardErrors },
        },
      },
      "/v1/organizations/{orgId}/partners/{partnerId}": {
        parameters: [
          { $ref: "#/components/parameters/orgId" },
          {
            name: "partnerId",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        get: {
          summary: "Détail d'un partenaire",
          "x-reffo-permission": "partners.read",
          responses: { "200": { description: "OK" }, ...standardErrors },
        },
      },
      "/v1/organizations/{orgId}/crm-integration": {
        parameters: [{ $ref: "#/components/parameters/orgId" }],
        get: {
          summary:
            "Configuration de l'intégration CRM (null si absente ; le jeton n'est jamais renvoyé)",
          "x-reffo-permission": "settings.manage",
          responses: { "200": { description: "OK" }, ...standardErrors },
        },
        put: {
          summary:
            "Enregistrer l'intégration CRM : URL appelée en POST, jeton Bearer (chiffré) et correspondance des champs",
          description:
            "À chaque affaire transmise par un apporteur, Reffo envoie en POST un JSON construit d'après fieldMapping (les clés pointées créent des objets imbriqués), avec les en-têtes Authorization: Bearer <jeton>, X-Reffo-Event, X-Reffo-Delivery et Idempotency-Key. `token` omis : le jeton existant est conservé.",
          "x-reffo-permission": "settings.manage",
          requestBody: {
            required: true,
            content: { "application/json": { schema: json(crmIntegrationSchema) } },
          },
          responses: { "200": { description: "OK" }, ...standardErrors },
        },
        delete: {
          summary: "Supprimer l'intégration CRM et son journal d'envois",
          "x-reffo-permission": "settings.manage",
          responses: { "204": { description: "Supprimée" }, ...standardErrors },
        },
      },
      "/v1/organizations/{orgId}/crm-integration/test": {
        parameters: [{ $ref: "#/components/parameters/orgId" }],
        post: {
          summary: "Envoyer une affaire fictive au CRM avec la configuration enregistrée",
          "x-reffo-permission": "settings.manage",
          responses: { "201": { description: "Envoi effectué (voir status)" }, ...standardErrors },
        },
      },
      "/v1/organizations/{orgId}/crm-integration/deliveries": {
        parameters: [{ $ref: "#/components/parameters/orgId" }],
        get: {
          summary: "Les 20 derniers envois au CRM",
          "x-reffo-permission": "settings.manage",
          responses: { "200": { description: "OK" }, ...standardErrors },
        },
      },
      "/v1/organizations/{orgId}/crm-integration/deliveries/{deliveryId}/retry": {
        parameters: [
          { $ref: "#/components/parameters/orgId" },
          {
            name: "deliveryId",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        post: {
          summary: "Renvoyer le même contenu au CRM",
          "x-reffo-permission": "settings.manage",
          responses: { "201": { description: "Envoi effectué (voir status)" }, ...standardErrors },
        },
      },
    },
  };
}

function queryParameters(schema: z.ZodObject) {
  const { properties = {} } = json(schema) as { properties?: Record<string, object> };
  return Object.entries(properties).map(([name, schema]) => ({ name, in: "query", schema }));
}
