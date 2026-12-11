import { describe, expect, it } from "vitest";
import { formatMoney, parseMoneyInput, sumByCurrency } from "./money";

describe("parseMoneyInput", () => {
  it.each([
    ["1250", 125000],
    ["1250,5", 125050],
    ["1 250,50", 125050],
    ["1250.05", 125005],
    ["0,01", 1],
    ["-12,30", -1230],
    ["1\u202f000", 100000],
  ])("parses %s", (input, expected) => {
    expect(parseMoneyInput(input, "EUR")).toBe(expected);
  });

  it("is exact where floating point is not (0.1 + 0.2)", () => {
    expect(parseMoneyInput("0,1", "EUR")! + parseMoneyInput("0,2", "EUR")!).toBe(30);
  });

  it.each(["", "abc", "1,234", "1.2.3", "12,"])("rejects or tolerates %s", (input) => {
    const result = parseMoneyInput(input, "EUR");
    if (input === "12,") expect(result).toBe(1200);
    else expect(result).toBeNull();
  });
});

describe("formatMoney", () => {
  it("formats minor units in French", () => {
    expect(formatMoney(125050, "EUR").replace(/\s/g, " ")).toBe("1 250,50 €");
  });
  it("rejects non-integer amounts", () => {
    expect(() => formatMoney(10.5, "EUR")).toThrow(RangeError);
  });
});

describe("sumByCurrency", () => {
  it("never mixes currencies", () => {
    expect(
      sumByCurrency([
        { amountMinor: 100, currency: "EUR" },
        { amountMinor: 250, currency: "CHF" },
        { amountMinor: 50, currency: "EUR" },
      ]),
    ).toEqual({ EUR: 150, CHF: 250 });
  });
});
