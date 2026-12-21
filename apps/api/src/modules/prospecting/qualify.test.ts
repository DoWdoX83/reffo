import { describe, expect, it } from "vitest";
import type { Evidence } from "./enrich";
import {
  type QualificationInput,
  type QualificationOutput,
  decide,
  maxReachableScore,
  qualificationOutputSchema,
  scoreProspect,
} from "./qualify";

const EVIDENCE: Evidence[] = [
  { id: "E1", url: "https://dupont.fr/partenaires", signal: "partnerProgram", excerpt: "Devenez apporteur d'affaires et rejoignez notre programme partenaires." },
  { id: "E2", url: "https://dupont.fr/partenaires", signal: "paidReferrals", excerpt: "Une commission vous est reversée pour chaque contrat signé." },
  { id: "E3", url: "https://dupont.fr/partenaires", signal: "recruitingPartners", excerpt: "Nous recherchons des apporteurs dans toute la région." },
  { id: "E4", url: "https://dupont.fr", signal: "insurance", excerpt: "Cabinet de courtage en assurance depuis 2004." },
];

function input(overrides: Partial<QualificationInput> = {}): QualificationInput {
  return {
    name: "Cabinet Dupont",
    sector: "insurance",
    nafCode: "66.22Z",
    sizeBracket: "02",
    sizeLabel: "3 à 5 salariés",
    city: "Lyon",
    description: null,
    evidence: EVIDENCE,
    email: { domainMatch: true, mxVerified: true },
    ...overrides,
  };
}

function ai(overrides: Partial<QualificationOutput> = {}): QualificationOutput {
  return {
    sector: "insurance",
    activitySummary: "Courtier en assurance avec un réseau d'apporteurs.",
    signals: {
      partnerProgram: { present: true, evidence: ["E1"] },
      paidReferrals: { present: true, evidence: ["E2"] },
      recruitingPartners: { present: true, evidence: ["E3"] },
      sectorMatch: { present: true, evidence: ["E4"] },
    },
    personalizationHook: { text: "Votre programme d'apporteurs d'affaires est ouvert à tous.", evidence: "E1" },
    needs: [],
    uncertain: false,
    uncertaintyReason: null,
    ...overrides,
  };
}

describe("scoreProspect", () => {
  it("gives every point when each claim is backed by matching evidence", () => {
    const score = scoreProspect(input(), ai());
    expect(score.score).toBe(100);
    expect(score.breakdown).toEqual({
      partnerProgram: 10,
      paidReferrals: 5,
      recruitingPartners: 5,
      sectorMatch: 45,
      companySize: 10,
      verifiedEmail: 25,
    });
  });

  it("qualifies a small broker of the sector with a verified address, partner signals or not", () => {
    const plain = input({ evidence: [EVIDENCE[3]!] });
    const a = ai({
      signals: {
        partnerProgram: { present: false, evidence: [] },
        paidReferrals: { present: false, evidence: [] },
        recruitingPartners: { present: false, evidence: [] },
        sectorMatch: { present: true, evidence: ["E4"] },
      },
      personalizationHook: { text: "Cabinet de courtage en assurance depuis 2004.", evidence: "E4" },
    });
    const score = scoreProspect(plain, a);
    expect(score.score).toBe(80);
    expect(decide(plain, a, score, 80).decision).toBe("qualified");
  });

  it("ignores claims citing evidence that does not support them", () => {
    const score = scoreProspect(
      input(),
      ai({ signals: { ...ai().signals, partnerProgram: { present: true, evidence: ["E4"] } } }),
    );
    expect(score.breakdown.partnerProgram).toBe(0);
    expect(score.unproven).toContain("partnerProgram");
  });

  it("ignores invented evidence ids", () => {
    const score = scoreProspect(
      input(),
      ai({ signals: { ...ai().signals, recruitingPartners: { present: true, evidence: ["E9"] } } }),
    );
    expect(score.breakdown.recruitingPartners).toBe(0);
  });

  it("does not count paid referrals without any partner programme", () => {
    const score = scoreProspect(
      input(),
      ai({
        signals: {
          ...ai().signals,
          partnerProgram: { present: false, evidence: [] },
          recruitingPartners: { present: false, evidence: [] },
        },
      }),
    );
    expect(score.breakdown.paidReferrals).toBe(0);
  });

  it("confirms credit brokers (NAF 66.19B is broad) with the website or the model's reading", () => {
    const credit = input({ sector: "credit", nafCode: "66.19B" });
    expect(scoreProspect(credit, null).breakdown.sectorMatch).toBe(0);
    expect(scoreProspect(credit, ai({ sector: "credit" })).breakdown.sectorMatch).toBe(45);
    const withProof = input({
      sector: "credit",
      nafCode: "66.19B",
      evidence: [...EVIDENCE, { id: "E5", url: "https://x.fr", signal: "credit", excerpt: "Courtier en crédit immobilier à Lyon." }],
    });
    expect(scoreProspect(withProof, null).breakdown.sectorMatch).toBe(45);
    expect(scoreProspect(withProof, ai({ sector: "other" })).breakdown.sectorMatch).toBe(0);
  });

  it("scores size from the registry and the e-mail only when verified", () => {
    expect(scoreProspect(input({ sizeBracket: "21" }), ai()).breakdown.companySize).toBe(0);
    expect(scoreProspect(input({ sizeBracket: null }), ai()).breakdown.companySize).toBe(10);
    expect(scoreProspect(input({ email: { domainMatch: true, mxVerified: false } }), ai()).breakdown.verifiedEmail).toBe(0);
    expect(scoreProspect(input({ email: { domainMatch: false, mxVerified: true } }), ai()).breakdown.verifiedEmail).toBe(10);
  });

  it("estimates the reachable score before any AI call", () => {
    expect(maxReachableScore(input())).toBe(100);
    expect(maxReachableScore(input({ evidence: [] }))).toBe(80);
    expect(maxReachableScore(input({ evidence: [], email: null }))).toBe(55);
  });
});

describe("decide (deterministic rules)", () => {
  it("qualifies a high score with a verifiable hook", () => {
    expect(decide(input(), ai(), scoreProspect(input(), ai()), 80).decision).toBe("qualified");
  });

  it("rejects prospects without a published address", () => {
    const i = input({ email: null });
    expect(decide(i, ai(), scoreProspect(i, ai()), 80).decision).toBe("rejected");
  });

  it("sends uncertain cases to manual review", () => {
    const a = ai({ uncertain: true, uncertaintyReason: "site en construction" });
    expect(decide(input(), a, scoreProspect(input(), a), 80).decision).toBe("manual_review");
  });

  it("qualifies without a verifiable hook: the e-mail uses a generic opening", () => {
    const noHook = ai({ personalizationHook: { text: "Un fait sans preuve valable ici.", evidence: "E9" } });
    expect(decide(input(), noHook, scoreProspect(input(), noHook), 80).decision).toBe("qualified");
  });

  it("never qualifies without a valid AI analysis", () => {
    expect(decide(input(), null, scoreProspect(input(), null), 80).decision).not.toBe("qualified");
  });

  it("rejects low scores and off-sector activities", () => {
    const weak = input({ evidence: [], sizeBracket: "21", email: { domainMatch: true, mxVerified: false } });
    const a = ai({ signals: { partnerProgram: { present: false, evidence: [] }, paidReferrals: { present: false, evidence: [] }, recruitingPartners: { present: false, evidence: [] }, sectorMatch: { present: true, evidence: [] } } });
    expect(decide(weak, a, scoreProspect(weak, a), 80).decision).toBe("rejected");
    const other = input({ nafCode: "70.22Z" });
    expect(decide(other, ai({ sector: "other" }), scoreProspect(other, ai({ sector: "other" })), 80).decision).toBe("rejected");
  });

  it("respects a configurable threshold", () => {
    const s = scoreProspect(input(), ai());
    expect(decide(input(), ai(), { ...s, score: 70 }, 90).decision).toBe("rejected");
    expect(decide(input(), ai(), { ...s, score: 85 }, 90).decision).toBe("manual_review");
    expect(decide(input(), ai(), { ...s, score: 85 }, 80).decision).toBe("qualified");
  });
});

describe("AI output validation", () => {
  it("accepts the expected JSON and refuses anything else", () => {
    expect(qualificationOutputSchema.safeParse(ai()).success).toBe(true);
    expect(qualificationOutputSchema.safeParse({ ...ai(), sector: "bank" }).success).toBe(false);
    expect(
      qualificationOutputSchema.safeParse({ ...ai(), signals: { ...ai().signals, partnerProgram: { present: true, evidence: ["<script>"] } } }).success,
    ).toBe(false);
    expect(qualificationOutputSchema.safeParse({ score: 100 }).success).toBe(false);
  });
});
