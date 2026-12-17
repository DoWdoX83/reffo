import { LEGAL_PATHS, LEGAL_VERSION } from "@reffo/utils";

export { LEGAL_PATHS };

export const legal = {
  company: "DOREVIA HOLDING",
  form: "société par actions simplifiée unipersonnelle (SASU)",
  capital: "1 €",
  siren: "105 563 639",
  rcs: "105 563 639 R.C.S. Thonon-les-Bains",
  vat: "FR91105563639",
  /** Full address: legal notice only (required by law), everywhere else the city. */
  address: "130 rue du 14 juin 1944, 01200 Éloise, France",
  city: "Éloise (Ain, France)",
  email: "contact@reffo.fr",
  version: LEGAL_VERSION,
  updatedAt: new Date(`${LEGAL_VERSION}T12:00:00Z`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }),
  /** Days during which data can still be exported after termination, before deletion. */
  exportWindowDays: 30,
  host: {
    name: "Vercel Inc.",
    address: "440 N Barranca Ave #4133, Covina, CA 91723, États-Unis",
    url: "https://vercel.com",
  },
} as const;

export type Subprocessor = {
  name: string;
  purpose: string;
  location: string;
  safeguards: string;
};

export const subprocessors: Subprocessor[] = [
  {
    name: "Supabase Inc.",
    purpose: "Base de données, authentification et stockage des fichiers",
    location: "Union européenne (Irlande)",
    safeguards: "Hébergement dans l'Union européenne",
  },
  {
    name: "Vercel Inc.",
    purpose: "Hébergement du site et des applications",
    location: "Union européenne et États-Unis",
    safeguards: "Data Privacy Framework, clauses contractuelles types",
  },
  {
    name: "Stripe Payments Europe, Ltd",
    purpose:
      "Paiement de l'abonnement, prélèvements SEPA, vérification d'identité et versement des commissions",
    location:
      "Union européenne (Irlande), avec des transferts possibles vers Stripe, Inc. (États-Unis)",
    safeguards: "Data Privacy Framework, clauses contractuelles types",
  },
  {
    name: "Resend (Plus Five Five, Inc.)",
    purpose: "Envoi des e-mails transactionnels",
    location: "États-Unis",
    safeguards: "Data Privacy Framework, clauses contractuelles types",
  },
  {
    name: "OVH SAS",
    purpose: "Messagerie de contact@reffo.fr (e-mails de prospection et réponses)",
    location: "Union européenne (France)",
    safeguards: "Hébergement dans l'Union européenne",
  },
  {
    name: "Groq, Inc.",
    purpose:
      "Analyse de données professionnelles publiques et rédaction des e-mails de prospection (aucune donnée des clients de la plateforme)",
    location: "États-Unis",
    safeguards: "Clauses contractuelles types",
  },
];
