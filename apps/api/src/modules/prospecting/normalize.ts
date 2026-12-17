import { createHash } from "node:crypto";

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

/** Registrable-ish host: lower case, no `www.`, no trailing dot, no port. */
export function normalizeDomain(input: string) {
  let host = input.trim().toLowerCase();
  try {
    if (/^[a-z]+:\/\//.test(host)) host = new URL(host).hostname;
  } catch {
    return "";
  }
  return host.replace(/:\d+$/, "").replace(/\.$/, "").replace(/^www\./, "");
}

export function normalizeSiren(input: string) {
  const digits = input.replace(/\D/g, "");
  return /^\d{9}$/.test(digits) ? digits : null;
}

/** Hashes stored in the opposition list. */
export const suppressionHash = {
  email: (email: string) => sha256(`email:${normalizeEmail(email)}`),
  domain: (domain: string) => sha256(`domain:${normalizeDomain(domain)}`),
  siren: (siren: string) => sha256(`siren:${normalizeSiren(siren) ?? siren}`),
};

const LEGAL_FORMS =
  /\b(sarl|sas|sasu|eurl|sa|sci|scp|selarl|snc|ei|eirl|ste|societe|cabinet|groupe|group|france)\b/g;

/** Candidate domains from a company name: "Cabinet Dupont Courtage" → dupontcourtage.fr… */
export function domainCandidates(names: string[], max = 8) {
  const out = new Set<string>();
  for (const raw of names) {
    const base = raw
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/\(.*?\)/g, " ")
      .replace(/&/g, " et ")
      .replace(/[^a-z0-9 ]/g, " ");
    const full = base.replace(/\s+/g, " ").trim();
    const stripped = base.replace(LEGAL_FORMS, " ").replace(/\s+/g, " ").trim();
    for (const words of new Set([stripped, full])) {
      if (!words || words.length < 3) continue;
      const joined = words.replace(/ /g, "");
      const dashed = words.replace(/ /g, "-");
      for (const label of new Set([joined, dashed])) {
        if (label.length < 3 || label.length > 63) continue;
        out.add(`${label}.fr`);
        out.add(`${label}.com`);
      }
    }
  }
  return [...out].slice(0, max);
}
