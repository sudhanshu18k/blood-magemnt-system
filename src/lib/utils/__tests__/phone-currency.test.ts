import { describe, expect, it } from "vitest";
import { formatIndianMobile, normalizeIndianMobile } from "../phone";
import { formatInrFromPaise, rupeesToPaise } from "../currency";

describe("Indian mobile normalization", () => {
  it("normalizes 10-digit, +91, 91, and 0-prefixed mobile numbers", () => {
    expect(normalizeIndianMobile("9876543210")).toBe("9876543210");
    expect(normalizeIndianMobile("+91 98765 43210")).toBe("9876543210");
    expect(normalizeIndianMobile("919876543210")).toBe("9876543210");
    expect(normalizeIndianMobile("09876543210")).toBe("9876543210");
  });

  it("rejects invalid Indian mobile numbers", () => {
    expect(normalizeIndianMobile("1234567890")).toBeNull();
    expect(normalizeIndianMobile("98765")).toBeNull();
    expect(normalizeIndianMobile(null)).toBeNull();
  });

  it("formats normalized mobile numbers cleanly", () => {
    expect(formatIndianMobile("9876543210")).toBe("+91 98765 43210");
    expect(formatIndianMobile(null)).toBe("No mobile");
  });
});

describe("Integer paise currency helpers", () => {
  it("converts rupee strings and numbers into exact integer paise", () => {
    expect(rupeesToPaise("450")).toBe(45000);
    expect(rupeesToPaise("450.5")).toBe(45050);
    expect(rupeesToPaise("1,299.99")).toBe(129999);
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(rupeesToPaise("0.00")).toBe(0);
  });

  it("rejects negative, NaN, or >2 decimal values", () => {
    expect(() => rupeesToPaise("-10")).toThrow();
    expect(() => rupeesToPaise("10.123")).toThrow();
    expect(() => rupeesToPaise("abc")).toThrow();
  });

  it("formats integer paise in INR and rejects non-integers", () => {
    expect(formatInrFromPaise(45050)).toContain("450.50");
    expect(() => formatInrFromPaise(10.5)).toThrow();
  });
});
