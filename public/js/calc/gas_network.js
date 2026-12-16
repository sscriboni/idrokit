/**
 * RF-04.1 — Perdita di carico rete gas multi-tratta (UNI 7129 — Formula di Renouard)
 * RF-04.2 — Aperture di ventilazione locali (6 cm²/kW, min 100 cm²)
 */
import { parseDecimal, round, isPositive, isNonNegative } from './utils.js';

export const GAS_PROPERTIES = {
  metano: {
    label: 'Metano (Gas Naturale)',
    pciKwhM3: 9.58,
    relativeDensity: 0.60,
    maxDeltaPMbar: 1.0,
  },
  gpl: {
    label: 'GPL (Propano)',
    pciKwhM3: 25.8,
    relativeDensity: 1.52,
    maxDeltaPMbar: 2.0,
  },
};

/**
 * Formula di Renouard bassa pressione (UNI 7129):
 * Δp [mbar] = 23200 * s * L_eq [m] * Q [m³/h]^1.82 * D_i [mm]^-4.82
 *
 * @param {object} params
 * @param {'metano'|'gpl'} params.gasType
 * @param {number|string} [params.eqFactor=1.2] Fattore maggiorazione lunghezza virtuale (default +20%)
 * @param {Array<{name?: string, powerKw: number|string, lengthM: number|string, innerMm: number|string}>} params.segments
 */
export function calcGasNetworkRenouard({ gasType = 'metano', eqFactor = 1.2, segments = [] }) {
  const gas = GAS_PROPERTIES[gasType] || GAS_PROPERTIES.metano;
  const kEq = parseDecimal(eqFactor);

  if (!isPositive(kEq)) {
    return { valid: false, error: 'Il fattore di lunghezza virtuale deve essere > 0 (es. 1,2).' };
  }
  if (!Array.isArray(segments) || segments.length === 0) {
    return { valid: false, error: 'Inserisci almeno una tratta gas.' };
  }

  let totalDeltaPMbar = 0;
  let totalLengthM = 0;
  let totalEqLengthM = 0;
  const results = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const pKw = parseDecimal(seg.powerKw);
    const len = parseDecimal(seg.lengthM);
    const dInt = parseDecimal(seg.innerMm);

    if (!isPositive(pKw) || !isPositive(len) || !isPositive(dInt)) {
      return {
        valid: false,
        error: `Tratta ${i + 1}: inserisci portata termica (kW), lunghezza (m) e Ø interno (mm) > 0.`,
      };
    }

    const flowM3h = pKw / gas.pciKwhM3;
    const eqLen = len * kEq;
    const deltaP = 23200 * gas.relativeDensity * eqLen * Math.pow(flowM3h, 1.82) * Math.pow(dInt, -4.82);

    totalDeltaPMbar += deltaP;
    totalLengthM += len;
    totalEqLengthM += eqLen;

    results.push({
      name: (seg.name || `Tratta ${i + 1}`).trim(),
      powerKw: round(pKw, 2),
      flowM3h: round(flowM3h, 3),
      lengthM: round(len, 2),
      eqLengthM: round(eqLen, 2),
      innerMm: round(dInt, 1),
      deltaPMbar: round(deltaP, 3),
    });
  }

  const compliant = totalDeltaPMbar <= gas.maxDeltaPMbar;

  // Identifica la tratta che incide maggiormente sulla perdita di carico
  let worstSegment = results[0];
  for (const r of results) {
    if (r.deltaPMbar > worstSegment.deltaPMbar) worstSegment = r;
  }

  return {
    valid: true,
    gasLabel: gas.label,
    maxDeltaPMbar: gas.maxDeltaPMbar,
    totalDeltaPMbar: round(totalDeltaPMbar, 3),
    totalLengthM: round(totalLengthM, 2),
    totalEqLengthM: round(totalEqLengthM, 2),
    compliant,
    worstSegmentName: worstSegment.name,
    segments: results,
  };
}

/**
 * RF-04.2 — Aperture di ventilazione locali (UNI 7129):
 * Sezione netta = max(100 cm², 6 cm²/kW).
 */
const STANDARD_GRILLES_CM = [
  { label: '15 × 15 cm', netCm2: 150 },
  { label: '20 × 20 cm', netCm2: 260 },
  { label: '25 × 25 cm', netCm2: 410 },
  { label: '30 × 30 cm', netCm2: 600 },
  { label: '40 × 20 cm', netCm2: 520 },
  { label: '40 × 30 cm', netCm2: 800 },
];

export function calcVentilationOpening({ totalPowerKw, noFlameSafety = false }) {
  const pKw = parseDecimal(totalPowerKw);
  if (!isPositive(pKw)) {
    return { valid: false, error: 'Inserisci la portata termica nominale totale (kW) > 0.' };
  }

  const rawCm2 = pKw * 6;
  const minCm2 = noFlameSafety ? 200 : 100;
  const requiredNetCm2 = Math.max(minCm2, rawCm2);

  // Diametro foro circolare equivalente (sezione netta piena)
  const eqDiameterCm = 2 * Math.sqrt(requiredNetCm2 / Math.PI);
  const eqDiameterMm = eqDiameterCm * 10;

  // Diametro tubo consigliato considerando ~20% ostruzione rete/griglia
  const grossDiameterMm = 2 * Math.sqrt((requiredNetCm2 / 0.8) / Math.PI) * 10;

  const suggestedGrille =
    STANDARD_GRILLES_CM.find((g) => g.netCm2 >= requiredNetCm2) ||
    STANDARD_GRILLES_CM[STANDARD_GRILLES_CM.length - 1];

  return {
    valid: true,
    requiredNetCm2: round(requiredNetCm2, 1),
    eqDiameterCm: round(eqDiameterCm, 1),
    eqDiameterMm: round(eqDiameterMm, 0),
    grossDiameterMm: round(grossDiameterMm, 0),
    suggestedGrille: suggestedGrille.label,
    minimumApplied: rawCm2 < minCm2,
  };
}
