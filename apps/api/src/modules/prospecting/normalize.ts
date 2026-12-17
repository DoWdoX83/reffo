import { createHash } from "node:crypto";
import type { ProspectSector } from "@reffo/types";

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
  /\b(sarl|sas|sasu|eurl|sa|sci|scp|selarl|snc|ei|eirl|ste|societe|cabinet|groupe|group|agence|france)\b/g;
const GENERIC_WORDS =
  /\b(et|de|du|des|la|le|les|conseils?|consulting|courtages?|courtiers?|assurances?|assur|finances?|financements?|credits?|prets?|patrimoine|gestion|privee|services?|associes|solutions?|partenaires?|immobilier|immo|wealth|manager|insurance)\b/g;
const SUFFIXES: Record<ProspectSector, string[]> = {
  insurance: ["assurances", "courtage", "assurance", "conseil", "patrimoine", "finance"],
  credit: ["courtage", "finance", "credit", "financement", "patrimoine", "conseil"],
};
const TLDS = ["fr", "com", "net", "eu"];

const words = (raw: string) =>
  raw
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/&/g, " et ")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const squash = (s: string) => s.replace(/\s+/g, " ").trim();

/** Distinctive part of each name: "Cabinet Dupont Courtage SARL" → "dupont". */
export function nameCores(names: string[]) {
  return [
    ...new Set(names.map((n) => squash(words(n).replace(LEGAL_FORMS, " ").replace(GENERIC_WORDS, " "))).filter((c) => c.length >= 2)),
  ];
}

/** Does the domain carry the company's own name (or a manager's surname)? */
export function domainCarriesName(domain: string, names: string[], people: string[] = []) {
  const label = normalizeDomain(domain).replace(/\.[a-z]+$/, "").replace(/-/g, "");
  const tokens = [
    ...nameCores(names).flatMap((c) => [c.replace(/ /g, ""), ...c.split(" ")]),
    ...people.map((p) => words(p).replace(/ /g, "")),
  ].filter((t) => t.length >= 4);
  return tokens.some((t) => label.includes(t));
}

export type DomainHints = { names: string[]; people?: string[]; city?: string | null; sector?: ProspectSector };

/**
 * Candidate domains derived from registry data, most specific first: full names, names
 * without legal forms, distinctive part + trade suffix or city, managers' surnames + suffix.
 * Candidates are only guesses: a site is accepted later only if it proves its identity.
 */
export function domainCandidates({ names, people = [], city, sector = "insurance" }: DomainHints, max = 240) {
  const labels: string[] = [];
  const push = (phrase: string) => {
    const p = squash(phrase);
    if (p.length < 3) return;
    for (const label of [p.replace(/ /g, ""), p.replace(/ /g, "-")]) {
      if (label.length >= 4 && label.length <= 40) labels.push(label);
    }
  };
  const suffixes = SUFFIXES[sector];
  const town = city ? words(city).replace(/\b(saint|sainte|st|ste|sur|en|le|la|les|de|du|des|et)\b/g, " ").trim().split(" ")[0] : "";
  for (const raw of names) {
    const full = words(raw);
    const stripped = squash(full.replace(LEGAL_FORMS, " "));
    push(full);
    push(stripped);
    push(stripped.replace(/\bet\b/g, " "));
  }
  for (const core of nameCores(names)) {
    if (core.includes(" ") || core.length >= 8) push(core);
    for (const suffix of suffixes) push(`${core} ${suffix}`);
    if (town && town.length >= 3) push(`${core} ${town}`);
  }
  for (const raw of names) {
    const initials = squash(words(raw).replace(LEGAL_FORMS, " ").replace(/\bet\b/g, " ")).split(" ");
    if (initials.length >= 3) push(initials.map((w) => w[0]).join(""));
  }
  for (const person of people) {
    const surname = words(person).split(" ")[0] ?? "";
    if (surname.length < 3) continue;
    for (const suffix of suffixes) push(`${surname} ${suffix}`);
  }
  const out = new Set<string>();
  for (const label of labels) for (const tld of TLDS) out.add(`${label}.${tld}`);
  return [...out].slice(0, max);
}
