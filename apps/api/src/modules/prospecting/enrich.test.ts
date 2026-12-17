import { describe, expect, it } from "vitest";
import { extractEmails, extractEvidence, pageMentionsPostcode, pageMentionsSiren, parsePage, pickEmail } from "./enrich";

const HTML = `<!doctype html><html><head><title>Cabinet Dupont</title>
<meta name="description" content="Courtier en assurance à Lyon"></head>
<body>
  <script>document.write("evil@dupont.fr")</script>
  <div hidden>cache@dupont.fr</div>
  <h1>Cabinet Dupont, courtier en assurance</h1>
  <p>Devenez apporteur d'affaires : une commission vous est reversée pour chaque contrat signé.</p>
  <p>Contact : contact@dupont.fr ou jean.martin@dupont.fr — Recrutement : rh@dupont.fr</p>
  <p>Partenaire : info@autre-site.fr · Gmail : cabinet.dupont@gmail.com · obfusqué : paul [at] dupont.fr</p>
  <a href="mailto:Partenaires@Dupont.fr?subject=Hello">Écrire</a>
  <a href="/mentions-legales">Mentions</a>
  <p>SIREN 123 456 789 – RCS Lyon</p>
</body></html>`;

describe("parsePage", () => {
  const page = parsePage("https://dupont.fr/", HTML);

  it("drops scripts and hidden content", () => {
    expect(page.text).not.toContain("evil@dupont.fr");
    expect(page.text).not.toContain("cache@dupont.fr");
    expect(page.title).toBe("Cabinet Dupont");
  });

  it("resolves links and mailtos", () => {
    expect(page.links).toContain("https://dupont.fr/mentions-legales");
    expect(page.mailtos).toEqual(["Partenaires@Dupont.fr"]);
  });

  it("finds the SIREN in its usual printed forms", () => {
    expect(pageMentionsSiren(page.text, "123456789")).toBe(true);
    expect(pageMentionsSiren("SIRET 123.456.789 00012", "123456789")).toBe(true);
    expect(pageMentionsSiren(page.text, "987654321")).toBe(false);
  });

  it("keeps short sourced excerpts per signal", () => {
    const evidence = extractEvidence(page);
    expect(evidence.length).toBeGreaterThan(0);
    expect(evidence.every((e) => e.excerpt.length <= 600 && e.url === "https://dupont.fr/")).toBe(true);
    expect(evidence.map((e) => e.signal)).toEqual(expect.arrayContaining(["partnerProgram", "paidReferrals", "insurance"]));
    expect(evidence[0]!.id).toBe("E1");
  });
});

describe("identity checks", () => {
  it("reads addresses declared in the site's structured data", () => {
    const page = parsePage(
      "https://dupont.fr/",
      `<html><head><script type="application/ld+json">{"@type":"InsuranceAgency","email":"mailto:accueil@dupont.fr"}</script></head><body>Cabinet</body></html>`,
    );
    expect(extractEmails(page, "dupont.fr").map((e) => e.email)).toEqual(["accueil@dupont.fr"]);
  });

  it("matches the head-office postcode as a whole number", () => {
    expect(pageMentionsPostcode("12 rue de la Paix, 01000 Bourg-en-Bresse", "01000")).toBe(true);
    expect(pageMentionsPostcode("Capital 1010001 €", "01000")).toBe(false);
  });
});

describe("extractEmails", () => {
  const page = parsePage("https://dupont.fr/contact", HTML);
  const emails = extractEmails(page, "dupont.fr");
  const addresses = emails.map((e) => e.email);

  it("only keeps published addresses of the company (or free mail)", () => {
    expect(addresses).toEqual(
      expect.arrayContaining(["contact@dupont.fr", "jean.martin@dupont.fr", "partenaires@dupont.fr", "cabinet.dupont@gmail.com"]),
    );
    expect(addresses).not.toContain("info@autre-site.fr");
  });

  it("never invents or decodes addresses and skips excluded mailboxes", () => {
    expect(addresses).not.toContain("paul@dupont.fr");
    expect(addresses).not.toContain("rh@dupont.fr");
    expect(addresses).not.toContain("evil@dupont.fr");
  });

  it("records the source page and prefers role addresses on the company domain", () => {
    expect(emails.every((e) => e.sourceUrl === "https://dupont.fr/contact")).toBe(true);
    expect(pickEmail(emails)?.email).toMatch(/^(contact|partenaires)@dupont\.fr$/);
    expect(pickEmail([])).toBeNull();
  });
});
