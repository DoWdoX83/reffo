import { describe, expect, it } from "vitest";
import {
  domainCandidates,
  domainCarriesName,
  nameCores,
  normalizeDomain,
  normalizeEmail,
  normalizeSiren,
  suppressionHash,
} from "./normalize";

describe("normalization (deduplication keys)", () => {
  it("normalizes e-mails, domains and SIREN", () => {
    expect(normalizeEmail("  Contact@Cabinet-Dupont.FR ")).toBe("contact@cabinet-dupont.fr");
    expect(normalizeDomain("https://www.Cabinet-Dupont.fr:443/contact")).toBe("cabinet-dupont.fr");
    expect(normalizeDomain("WWW.cabinet-dupont.fr.")).toBe("cabinet-dupont.fr");
    expect(normalizeSiren("123 456 789")).toBe("123456789");
    expect(normalizeSiren("12345678")).toBeNull();
  });

  it("hashes the same value the same way, whatever its form", () => {
    expect(suppressionHash.email("A@B.fr")).toBe(suppressionHash.email(" a@b.fr"));
    expect(suppressionHash.domain("https://www.b.fr")).toBe(suppressionHash.domain("b.fr"));
    expect(suppressionHash.siren("123 456 789")).toBe(suppressionHash.siren("123456789"));
  });

  it("never stores the clear value and separates kinds", () => {
    const hash = suppressionHash.email("a@b.fr");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain("a@b.fr");
    expect(suppressionHash.domain("b.fr")).not.toBe(suppressionHash.email("b.fr"));
  });

  it("derives candidate domains from company names, most specific first", () => {
    const candidates = domainCandidates({ names: ["CABINET DUPONT COURTAGE (SARL)"] });
    expect(candidates[0]).toBe("cabinetdupontcourtage.fr");
    expect(candidates).toEqual(expect.arrayContaining(["dupontcourtage.fr", "dupont-courtage.com", "dupont-assurances.fr"]));
    expect(candidates.every((d) => /^[a-z0-9-]+\.(fr|com|net|eu)$/.test(d))).toBe(true);
  });

  it("uses the trade, the town and the managers' surnames", () => {
    const candidates = domainCandidates({ names: ["DOMBES ASSURANCES"], people: ["MARTIN"], city: "VILLARS-LES-DOMBES", sector: "insurance" });
    expect(candidates).toEqual(expect.arrayContaining(["dombes-assurances.com", "dombesvillars.fr", "martin-assurances.fr"]));
    const credit = domainCandidates({ names: ["AD FINANCEMENTS"], sector: "credit" });
    expect(credit).toContain("ad-courtage.fr");
    expect(credit).not.toContain("ad.fr");
  });

  it("recognizes domains carrying the company name", () => {
    expect(domainCarriesName("www.marron-associes.fr", ["MARRON & ASSOCIES"])).toBe(true);
    expect(domainCarriesName("capital.fr", ["CAPITAL COURTAGE"])).toBe(true);
    expect(domainCarriesName("axa.fr", ["AGENCE RAPHOZ ALIBERT"])).toBe(false);
    expect(domainCarriesName("schaefer-assurances.fr", ["SAINT ANDRE CONSEILS"], ["SCHAEFER"])).toBe(true);
    expect(nameCores(["SARL BLANC-HUDRY", "CABINET DUPONT COURTAGE"])).toEqual(["blanc hudry", "dupont"]);
  });
});
