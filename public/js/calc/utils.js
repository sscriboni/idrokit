/**
 * Utility numeriche e di formattazione per calcoli da cantiere.
 * Gestisce input italiani con virgola o punto decimale.
 */

export function parseDecimal(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : NaN;
  }
  if (typeof value !== 'string') return NaN;
  const cleaned = value.trim().replace(/\s+/g, '').replace(',', '.');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return NaN;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : NaN;
}

export function round(value, decimals = 2) {
  if (!Number.isFinite(value)) return NaN;
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function formatIT(value, decimals = 2) {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('it-IT', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function isPositive(n) {
  return Number.isFinite(n) && n > 0;
}

export function isNonNegative(n) {
  return Number.isFinite(n) && n >= 0;
}
