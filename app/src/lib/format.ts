// Money is always a bigint in token base units. These helpers convert to and from the
// decimal strings people read and type, without ever going through floating point.

const DECIMAL_INPUT = /^\d+(\.\d+)?$/;

/** Formats base units as a decimal string with exactly `fractionDigits` digits, rounding down. */
export function formatTokenAmount(amount: bigint, decimals: number, fractionDigits = 2): string {
  if (amount < 0n) throw new RangeError("Token amounts cannot be negative.");
  const digits = Math.min(fractionDigits, decimals);
  const unit = 10n ** BigInt(decimals);
  const whole = amount / unit;
  if (digits === 0) return whole.toString();
  const fraction = (amount % unit) / 10n ** BigInt(decimals - digits);
  return `${whole.toString()}.${fraction.toString().padStart(digits, "0")}`;
}

/**
 * Parses a decimal string such as "12.5" into base units. Rejects empty input, negative
 * numbers, exponents and more fractional digits than the token has, instead of rounding.
 */
export function parseTokenAmount(input: string, decimals: number): bigint {
  const text = input.trim();
  if (!DECIMAL_INPUT.test(text)) {
    throw new Error(`"${input}" is not a valid amount. Use digits and an optional decimal point.`);
  }
  const [whole, fraction = ""] = text.split(".");
  if (fraction.length > decimals) {
    throw new Error(`Use at most ${decimals} decimal places.`);
  }
  return BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, "0") || "0");
}

/** Shortens a hex string to its first 4 and last 4 hex digits: 0x1a2b…9f0e. */
export function shortHex(value: string): string {
  if (value.length <= 12) return value;
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

const ZERO_HANDLE = /^0x0{64}$/i;

/** A zero handle means the contract has never stored a value there. */
export function isZeroHandle(handle: string): boolean {
  return ZERO_HANDLE.test(handle);
}
