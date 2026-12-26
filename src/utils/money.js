/**
 * Decimal-safe monetary utilities using integer minor units (e.g. paise/cents, 100 = 1 unit).
 * Eliminates floating-point drift across balances, splits, statements, and investments.
 */

const SCALE = 100;

/**
 * Converts a user input (string or number) into exact integer minor units.
 * Returns 0 for empty/null/undefined/invalid values when strict is false.
 */
export const toMinor = (value) => {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 0;
    return Math.round((value + Number.EPSILON) * SCALE);
  }
  const cleaned = String(value).replace(/,/g, '').trim();
  if (!cleaned || !/^-?\d*(\.\d*)?$/.test(cleaned) || cleaned === '-' || cleaned === '.' || cleaned === '-.') {
    return 0;
  }
  const isNeg = cleaned.startsWith('-');
  const unsigned = isNeg ? cleaned.slice(1) : cleaned;
  const [intPart = '0', decPart = ''] = unsigned.split('.');
  const padded = (decPart + '000').slice(0, 3);
  let minor = (Number(intPart || '0') * SCALE) + Number(padded.slice(0, 2));
  if (Number(padded[2]) >= 5) minor += 1;
  return isNeg ? -minor : minor;
};

/**
 * Converts integer minor units back to a standard 2-decimal number for storage/charts.
 */
export const fromMinor = (minor) => {
  if (!Number.isFinite(minor)) return 0;
  const rounded = Math.round(minor);
  return rounded === 0 ? 0 : Number((rounded / SCALE).toFixed(2));
};

/**
 * Adds any number of monetary values (major units) safely via integer minor units.
 */
export const safeAdd = (...values) => {
  const totalMinor = values.reduce((sum, v) => sum + toMinor(v), 0);
  return fromMinor(totalMinor);
};

/**
 * Subtracts b from a safely via integer minor units.
 */
export const safeSub = (a, b) => fromMinor(toMinor(a) - toMinor(b));

/**
 * Multiplies a monetary price by a quantity (supports fractional qty like 12.345 MF units).
 */
export const safeMul = (amount, qty) => {
  const q = Number(qty);
  if (!Number.isFinite(q)) return 0;
  return fromMinor(Math.round(toMinor(amount) * q));
};

/**
 * Divides a monetary amount by a divisor (integer-rounded to nearest minor unit).
 */
export const safeDiv = (amount, divisor) => {
  const d = Number(divisor);
  if (!Number.isFinite(d) || d === 0) return 0;
  return fromMinor(Math.round(toMinor(amount) / d));
};

/**
 * Splits a monetary amount evenly across `count` people while preserving exact total.
 * Returns array of `count` amounts whose sum equals `amount` to the exact paisa/cent.
 */
export const splitEvenly = (amount, count) => {
  const n = Math.max(1, Math.floor(Number(count) || 1));
  const totalMinor = toMinor(amount);
  const base = Math.floor(totalMinor / n);
  const remainder = totalMinor - base * n;
  return Array.from({ length: n }, (_, i) => fromMinor(base + (i < remainder ? 1 : 0)));
};

/**
 * Sums an array using a selector function in integer minor units.
 */
export const sumByMinor = (items, selector = (x) => x) => {
  if (!Array.isArray(items)) return 0;
  const total = items.reduce((acc, item) => acc + toMinor(selector(item)), 0);
  return fromMinor(total);
};

/**
 * Validates a monetary input string/number.
 * Returns { valid: boolean, value: number, minor: number, error: string }
 */
export const validateMoney = (raw, { allowZero = false, allowNegative = false, label = 'Amount' } = {}) => {
  if (raw === null || raw === undefined || String(raw).trim() === '') {
    return { valid: false, value: 0, minor: 0, error: `${label} is required.` };
  }
  const str = String(raw).replace(/,/g, '').trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(str)) {
    return { valid: false, value: 0, minor: 0, error: `Enter a valid ${label.toLowerCase()} (up to 2 decimal places).` };
  }
  const minor = toMinor(str);
  if (!allowNegative && minor < 0) {
    return { valid: false, value: 0, minor: 0, error: `${label} cannot be negative.` };
  }
  if (!allowZero && minor === 0) {
    return { valid: false, value: 0, minor: 0, error: `${label} must be greater than zero.` };
  }
  return { valid: true, value: fromMinor(minor), minor, error: '' };
};

/**
 * Formats a number as currency with decimal awareness.
 * mode: 'auto' (shows 2 decimals only if fractional), 'always' (always 2 decimals), 'compact' (whole if >= 1000? no, max 0)
 */
export const formatMoney = (amount, currencySymbol = '₹', { mode = 'auto', signed = false } = {}) => {
  const minor = toMinor(amount);
  const absVal = Math.abs(fromMinor(minor));
  const hasDecimals = Math.abs(minor % SCALE) !== 0;

  const locale = currencySymbol === '₹' ? 'en-IN' : 'en-US';
  let minFrac = 0;
  let maxFrac = 2;
  if (mode === 'always') {
    minFrac = 2;
    maxFrac = 2;
  } else if (mode === 'auto') {
    minFrac = hasDecimals ? 2 : 0;
    maxFrac = 2;
  } else if (mode === 'whole') {
    minFrac = 0;
    maxFrac = 0;
  }

  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: minFrac,
    maximumFractionDigits: maxFrac
  }).format(absVal);

  const prefix = minor < 0 ? '-' : (signed && minor > 0 ? '+' : '');
  return `${prefix}${currencySymbol}${formatted}`;
};

/**
 * Masks sensitive account / card / gift card numbers cleanly.
 */
export const maskNumber = (raw, visibleLast = 4) => {
  if (!raw) return '';
  const digits = String(raw).replace(/\s+/g, '');
  if (digits.length <= visibleLast) return `•••• ${digits}`;
  return `•••• ${digits.slice(-visibleLast)}`;
};

/**
 * Safe percentage calculation (returns number rounded to 1 decimal place).
 */
export const safePct = (part, total) => {
  const p = toMinor(part);
  const t = toMinor(total);
  if (t <= 0) return 0;
  return Number(((p / t) * 100).toFixed(1));
};

