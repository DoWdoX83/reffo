/** RIB document: PDF or image, stored in the private `partner-bank-documents` bucket. */
export const BANK_DOCUMENT_MAX_BYTES = 5 * 1024 * 1024;
export const BANK_DOCUMENT_TYPES = ["application/pdf", "image/png", "image/jpeg"] as const;
