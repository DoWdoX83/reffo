import type { ProspectingSettings } from "@reffo/types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const envValues: Record<string, unknown> = {};
vi.mock("@/config/env", () => ({ env: () => envValues }));

const { effectiveMinScore, effectiveTotalLimit, liveSendingBlockers, unsubscribeToken, unsubscribeTokenHash, visitToken, visitTokenHash } = await import(
  "./guards"
);
const { sectorCaps } = await import("./pipeline");

const settings: ProspectingSettings = {
  agentEnabled: true,
  dryRun: false,
  sendingAuthorized: true,
  minScore: 80,
  dailyEmailLimit: 50,
  campaignEmailLimit: 250,
  sectorSplit: { insurance: 25, credit: 25 },
  timezone: "Europe/Paris",
  workingDays: [1, 2, 3, 4, 5],
  sendStartHour: 9,
  sendEndHour: 17,
  braveDailyLimit: 40,
  braveMonthlyLimit: 900,
  braveCampaignLimit: 200,
  groqQualificationModel: "openai/gpt-oss-20b",
  groqCopyModel: "openai/gpt-oss-120b",
  groqDailyRequestLimit: 90,
  groqDailyTokenLimit: 150000,
  trialEnabled: true,
  trialDays: 7,
  pricingInEmail: true,
  providers: {
    recherche_entreprises: { enabled: true, authorized: true },
    brave: { enabled: false, authorized: false },
    orias: { enabled: false, authorized: false },
  },
  suspendedReason: null,
  suspendedAt: null,
  updatedAt: "2026-12-15T00:00:00Z",
};

const READY = {
  AGENT_ENABLED: true,
  AGENT_DRY_RUN: false,
  AGENT_DAILY_EMAIL_LIMIT: 50,
  AGENT_CAMPAIGN_EMAIL_LIMIT: 250,
  AGENT_MIN_LEAD_SCORE: 80,
  SMTP_HOST: "ssl0.ovh.net",
  SMTP_USER: "contact@reffo.fr",
  SMTP_PASSWORD: "secret-value",
  SMTP_FROM: "Dorian de Reffo <contact@reffo.fr>",
  CRON_SECRET: "x".repeat(32),
  SUPABASE_SECRET_KEY: "y".repeat(32),
};

beforeEach(() => {
  for (const key of Object.keys(envValues)) delete envValues[key];
  Object.assign(envValues, READY);
});

describe("live sending guard", () => {
  it("allows real sending only when every condition is met", () => {
    expect(liveSendingBlockers(settings)).toEqual([]);
  });

  it("stays in simulation by default (AGENT_DRY_RUN)", () => {
    envValues.AGENT_DRY_RUN = true;
    expect(liveSendingBlockers(settings).join()).toMatch(/AGENT_DRY_RUN/);
  });

  it.each([
    ["AGENT_ENABLED", () => (envValues.AGENT_ENABLED = false)],
    ["SMTP", () => delete envValues.SMTP_PASSWORD],
    ["CRON_SECRET", () => delete envValues.CRON_SECRET],
  ])("blocks without %s", (_, mutate) => {
    mutate();
    expect(liveSendingBlockers(settings).length).toBeGreaterThan(0);
  });

  it.each([
    ["agent disabled", { agentEnabled: false }],
    ["dry run", { dryRun: true }],
    ["provider terms not validated", { sendingAuthorized: false }],
    ["suspended", { suspendedReason: "quota" }],
  ])("blocks when %s", (_, overrides) => {
    expect(liveSendingBlockers({ ...settings, ...overrides }).length).toBeGreaterThan(0);
  });

  it("never prints secret values", () => {
    delete envValues.SMTP_HOST;
    expect(liveSendingBlockers(settings).join()).not.toContain("secret-value");
  });
});

describe("caps", () => {
  it("uses the lowest of campaign, settings and server ceilings", () => {
    expect(effectiveTotalLimit(250, settings)).toBe(250);
    expect(effectiveTotalLimit(250, { ...settings, campaignEmailLimit: 100 })).toBe(100);
    envValues.AGENT_CAMPAIGN_EMAIL_LIMIT = 50;
    expect(effectiveTotalLimit(250, settings)).toBe(50);
  });

  it("never lowers the minimum score under the server floor", () => {
    expect(effectiveMinScore({ ...settings, minScore: 60 })).toBe(80);
    expect(effectiveMinScore({ ...settings, minScore: 90 })).toBe(90);
  });

  it("splits the daily cap between sectors without exceeding quotas", () => {
    expect(sectorCaps(50, { insurance: 25, credit: 25 })).toEqual({ insurance: 25, credit: 25 });
    expect(sectorCaps(10, { insurance: 25, credit: 25 })).toEqual({ insurance: 5, credit: 5 });
    expect(sectorCaps(10, { insurance: 25, credit: 0 })).toEqual({ insurance: 10, credit: 0 });
    expect(sectorCaps(10, { insurance: 0, credit: 0 })).toEqual({ insurance: 0, credit: 0 });
  });
});

describe("unsubscribe tokens", () => {
  it("are unguessable, stable per e-mail and stored hashed", () => {
    const a = unsubscribeToken("11111111-1111-1111-1111-111111111111");
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(unsubscribeToken("11111111-1111-1111-1111-111111111111")).toBe(a);
    expect(unsubscribeToken("22222222-2222-2222-2222-222222222222")).not.toBe(a);
    expect(unsubscribeTokenHash(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(unsubscribeTokenHash(a)).not.toContain(a);
  });
});

describe("visit tokens", () => {
  it("are short, stable per e-mail, distinct from the opt-out token and stored hashed", () => {
    const id = "11111111-1111-1111-1111-111111111111";
    const v = visitToken(id);
    expect(v).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(visitToken(id)).toBe(v);
    expect(unsubscribeToken(id).startsWith(v)).toBe(false);
    expect(visitTokenHash(v)).not.toBe(unsubscribeTokenHash(v));
  });
});
