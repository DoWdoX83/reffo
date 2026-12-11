import { describe, expect, it } from "vitest";
import { escapeCsvCell, toCsv } from "./csv";
import { slugify } from "./slug";

describe("escapeCsvCell", () => {
  it.each(['=HYPERLINK("http://evil")', "+1+1", "-2+3", "@SUM(A1)", "\tcmd"])(
    "neutralizes formula %s",
    (value) => {
      expect(escapeCsvCell(value).replace(/^"/, "").startsWith("'")).toBe(true);
    },
  );

  it("keeps negative numbers as numbers", () => {
    expect(escapeCsvCell(-1250)).toBe("-1250");
  });

  it("quotes separators and quotes", () => {
    expect(escapeCsvCell('a;b "c"')).toBe('"a;b ""c"""');
  });

  it("produces a BOM-prefixed document", () => {
    expect(toCsv(["a", "b"], [[1, "x"]])).toBe("\uFEFFa;b\r\n1;x\r\n");
  });
});

describe("slugify", () => {
  it("normalizes accents and spaces", () => {
    expect(slugify("Électricité Générale & Fils")).toBe("electricite-generale-fils");
  });
  it("guarantees the minimal length", () => {
    expect(slugify("A")).toBe("a-org");
    expect(slugify("!!")).toBe("org");
  });
});
