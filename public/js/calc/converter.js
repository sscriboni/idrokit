/**
 * RF-05.3 — Convertitore idraulico e tabella equivalenza diametri.
 */
import { parseDecimal, round } from './utils.js';

export const POWER_FACTORS_TO_KW = {
  kw: 1,
  kcal_h: 1 / 859.8452,
  btu_h: 1 / 3412.142,
};

export const PRESSURE_FACTORS_TO_BAR = {
  bar: 1,
  mca: 1 / 10.19716,
  mbar: 0.001,
  kpa: 0.01,
  pa: 0.00001,
};

export const FLOW_FACTORS_TO_LS = {
  l_s: 1,
  l_min: 1 / 60,
  l_h: 1 / 3600,
  m3_h: 1 / 3.6,
};

function convertGroup(rawValue, fromUnit, factors) {
  const val = parseDecimal(rawValue);
  if (!Number.isFinite(val) || !factors[fromUnit]) return null;
  const base = val * factors[fromUnit];
  const out = {};
  for (const [unit, factor] of Object.entries(factors)) {
    out[unit] = round(base / factor, 4);
  }
  return out;
}

export function convertPower(value, fromUnit = 'kw') {
  return convertGroup(value, fromUnit, POWER_FACTORS_TO_KW);
}

export function convertPressure(value, fromUnit = 'bar') {
  return convertGroup(value, fromUnit, PRESSURE_FACTORS_TO_BAR);
}

export function convertFlow(value, fromUnit = 'l_min') {
  return convertGroup(value, fromUnit, FLOW_FACTORS_TO_LS);
}

/**
 * Tabella equivalenza diametri (3/8" -> 2") con diametri esterni/interni reali (mm)
 * per i principali materiali da cantiere.
 */
export const PIPE_TABLE = [
  {
    inches: '3/8"',
    dn: 10,
    acciaio: { ext: 17.2, int: 12.5, label: '3/8" (17,2×2,35)' },
    rame: { ext: 12, int: 10, label: 'Ø 12×1' },
    multistrato: { ext: 14, int: 10, label: 'Ø 14×2' },
    ppr: { ext: 16, int: 10.6, label: 'Ø 16×2,7' },
  },
  {
    inches: '1/2"',
    dn: 15,
    acciaio: { ext: 21.3, int: 16.0, label: '1/2" (21,3×2,65)' },
    rame: { ext: 15, int: 13, label: 'Ø 15×1' },
    multistrato: { ext: 16, int: 12, label: 'Ø 16×2' },
    ppr: { ext: 20, int: 13.2, label: 'Ø 20×3,4' },
  },
  {
    inches: '3/4"',
    dn: 20,
    acciaio: { ext: 26.9, int: 21.6, label: '3/4" (26,9×2,65)' },
    rame: { ext: 18, int: 16, label: 'Ø 18×1' },
    multistrato: { ext: 20, int: 16, label: 'Ø 20×2' },
    ppr: { ext: 25, int: 16.6, label: 'Ø 25×4,2' },
  },
  {
    inches: '1"',
    dn: 25,
    acciaio: { ext: 33.7, int: 27.2, label: '1" (33,7×3,25)' },
    rame: { ext: 22, int: 20, label: 'Ø 22×1' },
    multistrato: { ext: 26, int: 20, label: 'Ø 26×3' },
    ppr: { ext: 32, int: 21.2, label: 'Ø 32×5,4' },
  },
  {
    inches: '1" 1/4',
    dn: 32,
    acciaio: { ext: 42.4, int: 35.9, label: '1"1/4 (42,4×3,25)' },
    rame: { ext: 28, int: 26, label: 'Ø 28×1' },
    multistrato: { ext: 32, int: 26, label: 'Ø 32×3' },
    ppr: { ext: 40, int: 26.6, label: 'Ø 40×6,7' },
  },
  {
    inches: '1" 1/2',
    dn: 40,
    acciaio: { ext: 48.3, int: 41.8, label: '1"1/2 (48,3×3,25)' },
    rame: { ext: 35, int: 32, label: 'Ø 35×1,5' },
    multistrato: { ext: 40, int: 33, label: 'Ø 40×3,5' },
    ppr: { ext: 50, int: 33.2, label: 'Ø 50×8,4' },
  },
  {
    inches: '2"',
    dn: 50,
    acciaio: { ext: 60.3, int: 53.0, label: '2" (60,3×3,65)' },
    rame: { ext: 42, int: 39, label: 'Ø 42×1,5' },
    multistrato: { ext: 50, int: 42, label: 'Ø 50×4' },
    ppr: { ext: 63, int: 42.0, label: 'Ø 63×10,5' },
  },
];

export const PIPE_MATERIALS = [
  { key: 'multistrato', label: 'Multistrato (PE-X/Al)' },
  { key: 'rame', label: 'Rame (EN 1057)' },
  { key: 'acciaio', label: 'Acciaio (EN 10255)' },
  { key: 'ppr', label: 'PPR (PN20)' },
];

/**
 * Restituisce il diametro commerciale più vicino con diametro interno >= dMinMm.
 */
export function findCommercialPipe(dMinMm, material = 'multistrato') {
  if (!Number.isFinite(dMinMm) || dMinMm <= 0) return null;
  const match = PIPE_TABLE.find((row) => row[material] && row[material].int >= dMinMm);
  if (match) {
    return {
      found: true,
      inches: match.inches,
      dn: match.dn,
      ...match[material],
    };
  }
  const largest = PIPE_TABLE[PIPE_TABLE.length - 1];
  return {
    found: false,
    oversized: true,
    inches: largest.inches,
    dn: largest.dn,
    ...largest[material],
  };
}
