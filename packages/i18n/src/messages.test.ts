import { API_ERROR_CODES } from "@reffo/types";
import { INDUSTRIES } from "@reffo/validation";
import { describe, expect, it } from "vitest";
import { getMessages } from "./index";

describe("fr messages", () => {
  const fr = getMessages("fr");

  it("translates every API error code", () => {
    for (const code of API_ERROR_CODES) expect(fr.errors, code).toHaveProperty(code);
  });

  it("labels every industry", () => {
    for (const industry of INDUSTRIES)
      expect(fr.onboarding.industries, industry).toHaveProperty(industry);
  });
});
