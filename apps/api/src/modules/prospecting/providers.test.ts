import { describe, expect, it } from "vitest";
import { type RechercheResult, acceptRegistryCompany, registryPeople } from "./providers";

function company(overrides: Partial<RechercheResult> = {}): RechercheResult {
  return {
    siren: "123456789",
    nom_complet: "CABINET DUPONT COURTAGE",
    nom_raison_sociale: "CABINET DUPONT COURTAGE",
    sigle: null,
    activite_principale: "66.22Z",
    categorie_entreprise: "PME",
    etat_administratif: "A",
    statut_diffusion: "O",
    opposition_diffusion_commerciale: false,
    tranche_effectif_salarie: "02",
    nombre_etablissements_ouverts: 1,
    complements: { est_entrepreneur_individuel: false },
    siege: { etat_administratif: "A", code_pays_etranger: null },
    ...overrides,
  };
}

describe("acceptRegistryCompany", () => {
  it("accepts an active French SME broker", () => {
    expect(acceptRegistryCompany(company(), "insurance")).toBeNull();
  });

  it.each([
    [{ etat_administratif: "C" }, "inactive"],
    [{ statut_diffusion: "P" }, "not_public"],
    [{ opposition_diffusion_commerciale: true }, "commercial_opposition"],
    [{ complements: { est_entrepreneur_individuel: true } }, "individual"],
    [{ siege: { etat_administratif: "A", code_pays_etranger: "99109" } }, "foreign"],
    [{ categorie_entreprise: "GE" }, "too_large"],
    [{ tranche_effectif_salarie: "21" }, "too_large"],
    [{ nombre_etablissements_ouverts: 40 }, "too_large"],
    [{ activite_principale: "64.19Z" }, "sector"],
    [{ nom_complet: "BANQUE POPULAIRE COURTAGE" }, "bank_or_insurer"],
  ] as [Partial<RechercheResult>, string][])("rejects %o as %s", (overrides, reason) => {
    expect(acceptRegistryCompany(company(overrides), "insurance")).toBe(reason);
  });

  it("keeps only the surnames of natural-person managers", () => {
    const people = registryPeople({
      dirigeants: [
        { type_dirigeant: "personne physique", nom: "DAGIER (SCHAEFER)" },
        { type_dirigeant: "personne physique", nom: "SCHAEFER" },
        { type_dirigeant: "personne morale", nom: null },
      ],
    });
    expect(people).toEqual(["DAGIER", "SCHAEFER"]);
  });

  it("requires a credit-looking name for the broad 66.19B code", () => {
    const credit = { activite_principale: "66.19B" };
    expect(acceptRegistryCompany(company({ ...credit, nom_complet: "ALPHA PRET IMMO" }), "credit")).toBeNull();
    expect(acceptRegistryCompany(company({ ...credit, nom_complet: "ALPHA CHANGE DEVISES" }), "credit")).toBe("sector");
  });
});
