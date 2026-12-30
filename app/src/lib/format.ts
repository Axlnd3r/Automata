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

/** Keep at least two decimals when available, and every non-zero digit of a revealed amount. */
export function tokenFormatter(decimals: number | undefined): (amount: bigint) => string {
  return (amount) => {
    if (decimals === undefined) return `${amount} base units`;
    let digits = decimals;
    for (let units = amount; digits > 2 && units % 10n === 0n; units /= 10n) digits--;
    return `${formatTokenAmount(amount, decimals, digits)} cUSDCMock`;
  };
}

/** Parses a route segment into a campaign ID (a positive integer), or undefined. */
export function parseCampaignId(segment: string | string[] | undefined): bigint | undefined {
  if (typeof segment !== "string" || !/^[1-9]\d{0,17}$/.test(segment)) return undefined;
  return BigInt(segment);
}

/** Shortens a hex string to its first 4 and last 4 hex digits: 0x1a2b…9f0e. */
export function shortHex(value: string): string {
  if (value.length <= 12) return value;
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

/** Formats Unix seconds as a date and time in the viewer's locale and time zone. */
export function formatDateTime(seconds: bigint): string {
  return new Date(Number(seconds) * 1000).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/**
 * Converts the value of an `<input type="datetime-local">` (local time, e.g. "2026-12-20T18:00")
 * to Unix seconds.
 */
export function parseDateTimeLocal(value: string): bigint {
  const ms = new Date(value).getTime();
  if (!value || Number.isNaN(ms)) throw new Error("Pick a date and time.");
  return BigInt(Math.floor(ms / 1000));
}

const ZERO_HANDLE = /^0x0{64}$/i;

/** A zero handle means the contract has never stored a value there. */
export function isZeroHandle(handle: string): boolean {
  return ZERO_HANDLE.test(handle);
}
