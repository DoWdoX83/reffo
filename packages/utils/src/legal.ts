/**
 * Version of the legal documents published on the website. Bump it on any substantial change:
 * it is recorded on each account at sign-up as proof of which terms were accepted.
 */
export const LEGAL_VERSION = "2026-12-15";

/** Paths of the legal documents on the website. */
export const LEGAL_PATHS = {
  legalNotice: "/mentions-legales",
  privacy: "/confidentialite",
  companyTerms: "/cgv",
  partnerTerms: "/cgu-apporteurs",
  dataProcessing: "/accord-traitement-donnees",
} as const;
