import { describe, expect, it } from "vitest";
import { sanitizeProperties } from "./analytics";

describe("sanitizeProperties", () => {
  it("keeps campaign data and drops anything personal", () => {
    expect(
      sanitizeProperties({
        campaign: "pilote-courtiers",
        variant: "B",
        sector: "insurance",
        score: 90,
        email: "a@b.fr",
        company_name: "Dupont",
        siren: "123456789",
        domain: "dupont.fr",
        landing_url: "https://reffo.fr",
        note: "contact a@b.fr",
        link: "https://x.fr",
      }),
    ).toEqual({ campaign: "pilote-courtiers", variant: "B", sector: "insurance", score: 90 });
  });
});
