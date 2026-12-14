import type { CrmFieldSource } from "@reffo/validation";

export const FIELD_LABELS: Record<CrmFieldSource, string> = {
  "prospect.name": "Prospect · Nom du contact",
  "prospect.company": "Prospect · Société",
  "prospect.email": "Prospect · E-mail",
  "prospect.phone": "Prospect · Téléphone",
  "deal.title": "Affaire · Besoin du prospect",
  "deal.description": "Affaire · Description",
  "deal.type": "Affaire · Type d'affaire",
  "deal.estimatedAmount": "Affaire · Montant estimé",
  "deal.currency": "Affaire · Devise",
  "deal.reference": "Affaire · Référence Reffo",
  "deal.id": "Affaire · Identifiant",
  "deal.createdAt": "Affaire · Date de transmission",
  "deal.url": "Affaire · Lien vers Reffo",
  "partner.name": "Apporteur · Nom",
  "partner.email": "Apporteur · E-mail",
  "partner.phone": "Apporteur · Téléphone",
  "partner.id": "Apporteur · Identifiant",
  "organization.name": "Votre organisation · Nom",
};

export const FIELD_OPTIONS = (Object.keys(FIELD_LABELS) as CrmFieldSource[]).map((value) => ({
  value,
  label: FIELD_LABELS[value],
}));

export const SAMPLE_VALUES: Record<CrmFieldSource, string | number> = {
  "deal.id": "3f2c9a1e-7b4d-4e8a-9c21-5d6f8a0b1c2d",
  "deal.reference": "AFF-00042",
  "deal.title": "Rénovation de toiture",
  "deal.description": "Toiture de 120 m², devis souhaité avant fin du mois.",
  "deal.type": "Travaux",
  "deal.estimatedAmount": 12500,
  "deal.currency": "EUR",
  "deal.createdAt": "2026-12-14T10:30:00.000Z",
  "deal.url": "https://client.reffo.fr/o/…/deals/…",
  "prospect.name": "Camille Martin",
  "prospect.company": "Martin & Fils",
  "prospect.email": "camille.martin@example.com",
  "prospect.phone": "+33 6 12 34 56 78",
  "partner.id": "8b1e4c2a-0f3d-4a7b-b5e6-9c8d7f6a5b4c",
  "partner.name": "Jean Dupont",
  "partner.email": "jean.dupont@example.com",
  "partner.phone": "+33 6 98 76 54 32",
  "organization.name": "Votre organisation",
};

export const RECOMMENDED_FIELDS: { source: CrmFieldSource; key: string }[] = [
  { source: "prospect.name", key: "name" },
  { source: "prospect.company", key: "company" },
  { source: "prospect.email", key: "email" },
  { source: "prospect.phone", key: "phone" },
  { source: "deal.title", key: "subject" },
  { source: "deal.description", key: "description" },
  { source: "deal.estimatedAmount", key: "amount" },
  { source: "partner.name", key: "referrer" },
  { source: "deal.reference", key: "reffo_reference" },
];
