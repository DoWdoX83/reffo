import { describe, expect, it } from "vitest";
import {
  createOrganizationSchema,
  paginationQuerySchema,
  passwordSchema,
  updateOrganizationSchema,
} from "./index";

describe("createOrganizationSchema", () => {
  it("applies defaults", () => {
    expect(createOrganizationSchema.parse({ name: "  Acme  " })).toEqual({
      name: "Acme",
      defaultCurrency: "EUR",
    });
  });
  it("rejects unsupported currencies and malformed slugs", () => {
    expect(
      createOrganizationSchema.safeParse({ name: "Acme", defaultCurrency: "USD" }).success,
    ).toBe(false);
    expect(createOrganizationSchema.safeParse({ name: "Acme", slug: "-bad-" }).success).toBe(false);
  });
});

describe("updateOrganizationSchema", () => {
  it("rejects empty patches", () => {
    expect(updateOrganizationSchema.safeParse({}).success).toBe(false);
  });
});

describe("paginationQuerySchema", () => {
  it("coerces and bounds values", () => {
    expect(paginationQuerySchema.parse({ page: "2", pageSize: "50" })).toMatchObject({
      page: 2,
      pageSize: 50,
    });
    expect(paginationQuerySchema.safeParse({ pageSize: "1000" }).success).toBe(false);
    expect(paginationQuerySchema.safeParse({ sort: "name; drop table" }).success).toBe(false);
  });
});

describe("passwordSchema", () => {
  it("requires length and character classes", () => {
    expect(passwordSchema.safeParse("short").success).toBe(false);
    expect(passwordSchema.safeParse("alllowercase123").success).toBe(false);
    expect(passwordSchema.safeParse("Valid-Passw0rd").success).toBe(true);
  });
});
