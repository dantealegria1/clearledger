export interface CurrencyConfig {
  code: string;
  name: string;
  minorUnitDigits: number;
}

export const SUPPORTED_CURRENCIES: readonly CurrencyConfig[] = [
  { code: "MXN", name: "Mexican Peso (MXN)", minorUnitDigits: 2 },
  { code: "USD", name: "US Dollar (USD)", minorUnitDigits: 2 },
  { code: "EUR", name: "Euro (EUR)", minorUnitDigits: 2 },
  { code: "CAD", name: "Canadian Dollar (CAD)", minorUnitDigits: 2 },
  { code: "GBP", name: "British Pound (GBP)", minorUnitDigits: 2 },
  { code: "COP", name: "Colombian Peso (COP)", minorUnitDigits: 2 },
  { code: "ARS", name: "Argentine Peso (ARS)", minorUnitDigits: 2 },
  { code: "BRL", name: "Brazilian Real (BRL)", minorUnitDigits: 2 },
  { code: "CLP", name: "Chilean Peso (CLP)", minorUnitDigits: 0 },
  { code: "JPY", name: "Japanese Yen (JPY)", minorUnitDigits: 0 },
] as const;

const CURRENCY_MAP = new Map<string, CurrencyConfig>(
  SUPPORTED_CURRENCIES.map((c) => [c.code, c])
);

export function normalizeCurrencyCode(code: string | null | undefined): string {
  const normalized = (code ?? "").trim().toUpperCase();
  return CURRENCY_MAP.has(normalized) ? normalized : "USD";
}

export function isSupportedCurrency(code: string): boolean {
  return CURRENCY_MAP.has(code.trim().toUpperCase());
}

export function getMinorUnitDigits(currencyCode: string): number {
  return CURRENCY_MAP.get(normalizeCurrencyCode(currencyCode))?.minorUnitDigits ?? 2;
}

/**
 * Parses a decimal string (e.g. "1,250.50" or "-45.2") into exact integer minor units
 * using string manipulation only (never floating-point multiplication).
 * Returns null if the input is invalid or exceeds the currency's decimal precision.
 */
export function parseMajorToMinor(
  rawInput: string,
  currencyCode: string
): number | null {
  const cleaned = rawInput.trim().replace(/[\s,]/g, "");
  if (!cleaned) return null;

  const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(cleaned);
  if (!match) return null;

  const sign = match[1] === "-" ? -1 : 1;
  const intPart = match[2];
  const fracPart = match[3] ?? "";
  const digits = getMinorUnitDigits(currencyCode);

  if (fracPart.length > digits) {
    return null;
  }

  const paddedFrac = digits > 0 ? fracPart.padEnd(digits, "0") : "";
  const combined = `${intPart}${paddedFrac}`.replace(/^0+(?=\d)/, "");
  const numeric = Number(combined);

  if (!Number.isSafeInteger(numeric)) {
    return null;
  }

  const signed = numeric === 0 ? 0 : sign * numeric;
  return Number.isSafeInteger(signed) ? signed : null;
}

/**
 * Converts integer minor units to an exact decimal string for form inputs.
 */
export function minorToEditableInput(
  minorUnits: number,
  currencyCode: string
): string {
  const safe = Math.trunc(minorUnits);
  const digits = getMinorUnitDigits(currencyCode);
  const sign = safe < 0 ? "-" : "";
  const absStr = String(Math.abs(safe));

  if (digits === 0) {
    return `${sign}${absStr}`;
  }

  const padded = absStr.padStart(digits + 1, "0");
  const splitIdx = padded.length - digits;
  return `${sign}${padded.slice(0, splitIdx)}.${padded.slice(splitIdx)}`;
}

/**
 * Formats integer minor units as a display currency string using an explicit locale
 * to avoid SSR/client hydration mismatches.
 */
export function formatMinor(minorUnits: number, currencyCode: string): string {
  const code = normalizeCurrencyCode(currencyCode);
  const digits = getMinorUnitDigits(code);
  const divisor = 10 ** digits;
  const value = Math.trunc(minorUnits) / divisor;

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: code,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}
