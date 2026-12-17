import { describe, expect, it } from "vitest";
import { domainCandidates, normalizeDomain, normalizeEmail, normalizeSiren, suppressionHash } from "./normalize";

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

  it("derives candidate domains from company names", () => {
    const candidates = domainCandidates(["CABINET DUPONT COURTAGE (SARL)"]);
    expect(candidates).toContain("dupontcourtage.fr");
    expect(candidates.length).toBeLessThanOrEqual(8);
    expect(candidates.every((d) => /^[a-z0-9-]+\.(fr|com)$/.test(d))).toBe(true);
  });
});
