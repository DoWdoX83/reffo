import type { ProspectVariant } from "@reffo/types";
import { describe, expect, it } from "vitest";
import { CTA_PLACEHOLDER } from "./config";
import {
  allowedVariants,
  composeHtml,
  composeMessage,
  copyOutputSchema,
  copyUserMessage,
  genericHook,
  normalizeCompanyName,
  pickVariant,
  titleCaseName,
  trackedUrl,
  validateCopy,
  wordCount,
} from "./copywriting";

const BASE = `Bonjour,

J'ai vu que votre cabinet anime un réseau d'apporteurs d'affaires pour développer son activité de courtage en assurance. Reffo aide les cabinets comme le vôtre à centraliser les recommandations reçues, à suivre chaque affaire jusqu'à la signature et à calculer les commissions dues à vos partenaires. Chaque apporteur dispose de son propre espace pour transmettre ses contacts et suivre leur avancement, ce qui limite les relances et les tableaux partagés. Vous pouvez découvrir le fonctionnement en quelques minutes ici : ${CTA_PLACEHOLDER}

Bonne journée,`;

const TRIAL = " Vous pouvez l'essayer gratuitement pendant 7 jours, sans coordonnées bancaires.";
const PRICE = " L'abonnement coûte 49 € HT par mois.";
const withExtra = (extra: string) => BASE.replace(" Vous pouvez découvrir", `${extra} Vous pouvez découvrir`);
const opts = { trialDays: 7, pricing: true, requirePlaceholder: true };
const subject = "Vos apporteurs d'affaires";

describe("validateCopy", () => {
  it("accepts a compliant variant A e-mail", () => {
    expect(wordCount(BASE)).toBeGreaterThanOrEqual(70);
    expect(wordCount(BASE)).toBeLessThanOrEqual(120);
    expect(validateCopy({ subject, body: BASE }, "A", opts)).toEqual([]);
  });

  it("accepts the trial in B and the price in C", () => {
    expect(validateCopy({ subject, body: withExtra(TRIAL) }, "B", opts)).toEqual([]);
    expect(validateCopy({ subject, body: withExtra(PRICE + TRIAL) }, "C", opts)).toEqual([]);
    expect(validateCopy({ subject, body: withExtra(PRICE + TRIAL) }, "E", opts)).toEqual([]);
  });

  it("requires variant D to end with a direct question", () => {
    const body = withExtra(PRICE + TRIAL).replace("Bonne journée,", "Voulez-vous que je vous ouvre un accès cette semaine ?");
    expect(validateCopy({ subject, body }, "D", opts)).toEqual([]);
    expect(validateCopy({ subject, body: withExtra(PRICE + TRIAL) }, "D", opts)).toContain("ne se termine pas par une question directe");
  });

  it("refuses the trial or the price outside their variant", () => {
    expect(validateCopy({ subject, body: withExtra(TRIAL) }, "A", opts)).toContain("mentionne un essai non proposé");
    expect(validateCopy({ subject, body: withExtra(PRICE) }, "B", opts)).toContain("mentionne un tarif hors variantes C, D et E");
    expect(validateCopy({ subject, body: withExtra(" L'abonnement coûte 59 € HT par mois." + TRIAL) }, "C", opts)).toContain(
      "tarif différent de 49 € HT/mois",
    );
    expect(validateCopy({ subject, body: withExtra(TRIAL.replace("7", "14")) }, "B", opts)).toContain(
      "durée d'essai différente de 7 jours",
    );
  });

  it.each([
    [" Je vous propose une démo.", "propose une démonstration"],
    [" Prenons rendez-vous.", "propose un rendez-vous"],
    [" Appelez-moi au besoin.", "propose un appel"],
    [" Une visio rapide ?", "propose une visioconférence"],
    [" Offre limitée, ne tardez pas.", "crée un faux sentiment d'urgence"],
    [" Voir www.exemple.fr pour plus.", "contient un lien (seul le lien Reffo est ajouté automatiquement)"],
    [" Écrivez à jean@exemple.fr directement.", "contient une adresse e-mail"],
    [" Vous cherchez à automatiser ce suivi.", "prête une intention ou un besoin à l'entreprise"],
    [" Découvrez comment votre cabinet accompagne ses clients.", "contient une formule publicitaire"],
  ])("refuses %s", (extra, message) => {
    expect(validateCopy({ subject, body: withExtra(extra) }, "A", opts)).toContain(message);
  });

  it("rewrites a registry name copied in capitals", () => {
    expect(titleCaseName("SOCIETE DE COURTAGE DU VAL DE SAONE")).toBe("Societe de Courtage du Val de Saone");
    const fixed = normalizeCompanyName({ subject, body: "Bonjour, ALTAES ASSURANCES travaille avec vous." }, "ALTAES ASSURANCES");
    expect(fixed.body).toBe("Bonjour, Altaes Assurances travaille avec vous.");
    expect(normalizeCompanyName({ subject, body: "Bonjour, Dupont SAS." }, "Dupont SAS").body).toBe("Bonjour, Dupont SAS.");
  });

  it("refuses the company name shouted in capitals", () => {
    const shouted = withExtra(" ALTAES ASSURANCES travaille avec des partenaires.");
    expect(validateCopy({ subject, body: shouted }, "A", { ...opts, companyName: "ALTAES ASSURANCES" })).toContain(
      "nom de l'entreprise écrit en majuscules",
    );
    const normal = withExtra(" Altaes Assurances travaille avec des partenaires.");
    expect(validateCopy({ subject, body: normal }, "A", { ...opts, companyName: "ALTAES ASSURANCES" })).toEqual([]);
  });

  it("checks length, link, greeting and signature", () => {
    expect(validateCopy({ subject, body: `Bonjour, trop court ${CTA_PLACEHOLDER}` }, "A", opts)[0]).toMatch(/longueur/);
    expect(validateCopy({ subject, body: BASE.replace(CTA_PLACEHOLDER, "") }, "A", opts).join()).toMatch(/exactement une fois/);
    expect(validateCopy({ subject, body: `${BASE} ${CTA_PLACEHOLDER}` }, "A", opts).join()).toMatch(/exactement une fois/);
    expect(validateCopy({ subject, body: BASE.replace("Bonjour,", "Salut,") }, "A", opts)).toContain("ne commence pas par « Bonjour, »");
    expect(validateCopy({ subject, body: `${BASE}\nDorian` }, "A", opts)).toContain("contient une signature (ajoutée automatiquement)");
    expect(validateCopy({ subject: "Incroyable !", body: BASE }, "A", opts)).toContain("objet avec point d'exclamation");
  });
});

describe("variants", () => {
  it("only offers variants allowed by the settings", () => {
    expect(allowedVariants(["A", "B", "C"], true, true)).toEqual(["A", "B", "C"]);
    expect(allowedVariants(["A", "B", "C"], true, false)).toEqual(["A", "B"]);
    expect(allowedVariants(["A", "B", "C"], false, true)).toEqual(["A"]);
    expect(allowedVariants(["C"], false, false)).toEqual(["A"]);
    expect(allowedVariants(["C", "D", "E"], true, true)).toEqual(["C", "D", "E"]);
    expect(allowedVariants(["C", "D", "E"], true, false)).toEqual(["A"]);
  });

  it("gives variant E the profitability argument and D, E the price and the trial", () => {
    const base = { companyName: "X", sector: "credit" as const, hook: null, needs: [], trialDays: 7, pricing: true };
    expect(copyUserMessage({ ...base, variant: "E" })).toContain("rapporte en général");
    expect(copyUserMessage({ ...base, variant: "D" })).not.toContain("rapporte en général");
    for (const variant of ["D", "E"] as const) {
      expect(copyUserMessage({ ...base, variant })).toContain("49 € HT");
      expect(copyUserMessage({ ...base, variant })).toContain("7 jours");
    }
  });

  it("balances variants per sector", () => {
    expect(pickVariant(["A", "B", "C"], {})).toBe("A");
    expect(pickVariant(["A", "B", "C"], { A: 1 })).toBe("B");
    expect(pickVariant(["A", "B", "C"], { A: 2, B: 2, C: 1 })).toBe("C");
    const counts: Partial<Record<ProspectVariant, number>> = { C: 0, D: 0, E: 0 };
    for (let i = 0; i < 30; i += 1) {
      const v = pickVariant(["C", "D", "E"], counts);
      counts[v] = (counts[v] ?? 0) + 1;
    }
    expect(counts).toEqual({ C: 10, D: 10, E: 10 });
  });
});

describe("copy input", () => {
  const base = { companyName: "ALTAES", sector: "credit" as const, needs: [], variant: "A" as const, trialDays: null, pricing: false };

  it("passes the verified hook when there is one", () => {
    const message = copyUserMessage({ ...base, hook: "Le cabinet accompagne les primo-accédants." });
    expect(message).toContain("Le cabinet accompagne les primo-accédants.");
    expect(message).not.toContain("accroche_generique");
  });

  it("falls back to a generic opening based on the activity only", () => {
    const message = copyUserMessage({ ...base, hook: null });
    expect(message).toContain(genericHook("credit"));
    expect(genericHook("credit")).toContain("courtage en crédit");
  });
});

describe("final message", () => {
  const url = trackedUrl("https://reffo.fr", "pilote-courtiers", "B", "insurance");

  it("tags the link with campaign data only", () => {
    const params = new URL(url).searchParams;
    expect(Object.fromEntries(params)).toEqual({
      utm_source: "reffo_outreach",
      utm_medium: "email",
      utm_campaign: "pilote-courtiers",
      utm_content: "B",
      utm_term: "insurance",
    });
  });

  it("adds the opaque visit token when given", () => {
    const params = new URL(trackedUrl("https://reffo.fr", "pilote-courtiers", "B", "insurance", "abcdefghijklmnopqrstuv")).searchParams;
    expect(params.get("rid")).toBe("abcdefghijklmnopqrstuv");
  });

  it("adds the link once, the signature, the legal notice and the opt-out", () => {
    const text = composeMessage({
      body: BASE,
      ctaUrl: url,
      unsubscribeUrl: "https://api.reffo.fr/v1/prospecting/unsubscribe/token",
      privacyUrl: "https://reffo.fr/confidentialite",
      sector: "insurance",
      website: "dupont.fr",
    });
    expect(text).not.toContain(CTA_PLACEHOLDER);
    expect(text.split(url)).toHaveLength(2);
    expect(text).toContain("Dorian\nFondateur de Reffo\ncontact@reffo.fr");
    expect(text).toContain("DOREVIA HOLDING");
    expect(text).toContain("https://api.reffo.fr/v1/prospecting/unsubscribe/token");
    expect(text).toContain("STOP");
    expect(text).not.toMatch(/<img|<html/i);
  });

  it("renders the same message in the Reffo HTML layout", () => {
    const optOut = "https://api.reffo.fr/v1/prospecting/unsubscribe/token";
    const html = composeHtml(
      {
        body: `Bonjour,\n\nVotre cabinet <b>Dupont</b> anime un réseau.\n${CTA_PLACEHOLDER}\nJe reste disponible.`,
        ctaUrl: url,
        unsubscribeUrl: optOut,
        privacyUrl: "https://reffo.fr/confidentialite",
        sector: "insurance",
        website: "dupont.fr",
      },
      "https://reffo.fr",
    );
    expect(html).not.toContain(CTA_PLACEHOLDER);
    expect(html).toContain(">Découvrir Reffo</a>");
    expect(html).toContain(`href="${url.replaceAll("&", "&amp;")}"`);
    expect(html.indexOf("Découvrir Reffo")).toBeLessThan(html.indexOf("Je reste disponible."));
    expect(html).toContain("&lt;b&gt;Dupont&lt;/b&gt;");
    expect(html).toContain(">Dorian</strong>");
    expect(html).toContain(`href="${optOut}"`);
    expect(html).toContain("STOP");
    expect(html).not.toContain("Le bouton ne fonctionne pas");
    expect(html).not.toMatch(/<h1/);
    expect(html).toContain('src="cid:');
    expect(html).not.toMatch(/(src|<link[^>]*href)="https?:/);
  });

  it("validates the AI JSON shape", () => {
    expect(copyOutputSchema.safeParse({ subject, body: BASE, argument: "réseau d'apporteurs" }).success).toBe(true);
    expect(copyOutputSchema.safeParse({ subject: "x", body: BASE, argument: "" }).success).toBe(false);
    expect(copyOutputSchema.safeParse({ body: BASE }).success).toBe(false);
  });
});
