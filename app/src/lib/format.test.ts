import { describe, expect, it } from "vitest";
import {
  formatTokenAmount,
  isZeroHandle,
  parseCampaignId,
  parseDateTimeLocal,
  parseTokenAmount,
  shortHex,
  tokenFormatter,
} from "./format";

describe("formatTokenAmount", () => {
  it("formats 6-decimal base units with two fraction digits", () => {
    expect(formatTokenAmount(10_000_000n, 6)).toBe("10.00");
    expect(formatTokenAmount(1_234_567n, 6)).toBe("1.23");
  });

  it("rounds down rather than up", () => {
    expect(formatTokenAmount(1_999_999n, 6)).toBe("1.99");
  });

  it("keeps leading zeros in the fraction", () => {
    expect(formatTokenAmount(1_050_000n, 6)).toBe("1.05");
    expect(formatTokenAmount(5n, 6, 6)).toBe("0.000005");
  });

  it("handles zero fraction digits and zero-decimal tokens", () => {
    expect(formatTokenAmount(12_345_678n, 6, 0)).toBe("12");
    expect(formatTokenAmount(42n, 0)).toBe("42");
  });

  it("rejects negative amounts", () => {
    expect(() => formatTokenAmount(-1n, 6)).toThrow(RangeError);
  });
});

describe("parseTokenAmount", () => {
  it("parses whole and fractional amounts into base units", () => {
    expect(parseTokenAmount("10", 6)).toBe(10_000_000n);
    expect(parseTokenAmount("2.5", 6)).toBe(2_500_000n);
    expect(parseTokenAmount(" 0.000001 ", 6)).toBe(1n);
  });

  it("round-trips with formatTokenAmount", () => {
    expect(formatTokenAmount(parseTokenAmount("123.45", 6), 6)).toBe("123.45");
  });

  it("rejects more fractional digits than the token has", () => {
    expect(() => parseTokenAmount("1.0000001", 6)).toThrow("at most 6 decimal places");
  });

  it("rejects empty, negative and non-decimal input", () => {
    for (const input of ["", "-1", "1e6", "abc", "1.", ".5", "1,5"]) {
      expect(() => parseTokenAmount(input, 6)).toThrow("not a valid amount");
    }
  });
});

describe("shortHex", () => {
  it("keeps the first 4 and last 4 hex digits", () => {
    expect(shortHex("0x1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9f0e")).toBe("0x1a2b…9f0e");
  });

  it("leaves short values unchanged", () => {
    expect(shortHex("0x1234")).toBe("0x1234");
  });
});

describe("parseDateTimeLocal", () => {
  it("converts a local date and time to Unix seconds", () => {
    const expected = BigInt(Math.floor(new Date("2026-12-20T18:00").getTime() / 1000));
    expect(parseDateTimeLocal("2026-12-20T18:00")).toBe(expected);
  });

  it("rejects empty and invalid values", () => {
    expect(() => parseDateTimeLocal("")).toThrow("Pick a date and time.");
    expect(() => parseDateTimeLocal("not a date")).toThrow("Pick a date and time.");
  });
});

describe("parseCampaignId", () => {
  it("accepts positive integers", () => {
    expect(parseCampaignId("1")).toBe(1n);
    expect(parseCampaignId("42")).toBe(42n);
  });

  it("rejects zero, signs, decimals, arrays and missing values", () => {
    for (const segment of ["0", "-1", "01", "1.5", "abc", "", undefined, ["1"]]) {
      expect(parseCampaignId(segment)).toBeUndefined();
    }
  });
});

describe("tokenFormatter", () => {
  it("preserves exact cUSDCMock amounts at display boundaries", () => {
    const format = tokenFormatter(6);
    expect(format(0n)).toBe("0.00 cUSDCMock");
    expect(format(1n)).toBe("0.000001 cUSDCMock");
    expect(format(9_999n)).toBe("0.009999 cUSDCMock");
    expect(format(10_000n)).toBe("0.01 cUSDCMock");
    expect(format(1_000_010n)).toBe("1.00001 cUSDCMock");
    expect(format(1_999_999n)).toBe("1.999999 cUSDCMock");
    expect(format((1n << 64n) - 1n)).toBe("18446744073709.551615 cUSDCMock");
  });

  it("round-trips deterministic amounts at different token precisions", () => {
    for (const decimals of [0, 1, 2, 6, 8, 18]) {
      const format = tokenFormatter(decimals);
      for (const value of [0n, 1n, 10n, 999n, 100_000n, 999_999n, 10n ** 18n, (1n << 64n) - 1n]) {
        const numeric = format(value).split(" ")[0];
        expect(parseTokenAmount(numeric, decimals)).toBe(value);
      }
    }
  });

  it("formats with the token decimals once known", () => {
    expect(tokenFormatter(6)(2_500_000n)).toBe("2.50 cUSDCMock");
    expect(tokenFormatter(undefined)(5n)).toBe("5 base units");
  });
});

describe("isZeroHandle", () => {
  it("detects the zero handle", () => {
    expect(isZeroHandle(`0x${"0".repeat(64)}`)).toBe(true);
    expect(isZeroHandle(`0x${"0".repeat(63)}1`)).toBe(false);
  });
});
