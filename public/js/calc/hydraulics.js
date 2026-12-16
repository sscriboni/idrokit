/**
 * RF-01.3 — Portata circuiti e circolatori
 * RF-02.2 — Diametro interno tubazioni
 * RF-01.4 — Vaso di espansione chiuso (riscaldamento)
 */
import { parseDecimal, round, isPositive, isNonNegative } from './utils.js';
import { findCommercialPipe } from './converter.js';

/**
 * Calcola la portata del circuito da potenza termica (kW) e salto termico ΔT (°C).
 * G [m³/h] = P [kW] * 0.86 / ΔT  =>  G [l/h] = P [kW] * 860 / ΔT
 */
export function calcCircuitFlow({ powerKw, deltaTC }) {
  const P = parseDecimal(powerKw);
  const dt = parseDecimal(deltaTC);

  if (!isPositive(P) || !isPositive(dt)) {
    return { valid: false, error: 'Inserisci potenza (kW) e salto termico ΔT (°C) maggiori di zero.' };
  }

  const flowLh = (P * 860) / dt;
  const flowLmin = flowLh / 60;
  const flowLs = flowLh / 3600;
  const flowM3h = flowLh / 1000;

  return {
    valid: true,
    flowLh: round(flowLh, 1),
    flowLmin: round(flowLmin, 2),
    flowLs: round(flowLs, 4),
    flowM3h: round(flowM3h, 3),
  };
}

/**
 * Calcola diametro interno minimo tubazione: D = 35.68 * sqrt(Q_ls / v_ms)
 * e suggerisce il diametro commerciale per materiale.
 */
export function calcPipeDiameter({ flowValue, flowUnit = 'l_min', velocityMs, material = 'multistrato' }) {
  const qRaw = parseDecimal(flowValue);
  const v = parseDecimal(velocityMs);

  if (!isPositive(qRaw) || !isPositive(v)) {
    return { valid: false, error: 'Inserisci portata e velocità massima maggiori di zero.' };
  }

  let qLs = qRaw;
  if (flowUnit === 'l_min') qLs = qRaw / 60;
  else if (flowUnit === 'l_h') qLs = qRaw / 3600;
  else if (flowUnit === 'm3_h') qLs = qRaw / 3.6;

  const dMinMm = 35.6825 * Math.sqrt(qLs / v);
  const commercial = findCommercialPipe(dMinMm, material);

  let actualVelocityMs = null;
  if (commercial && commercial.int > 0) {
    const areaM2 = Math.PI * Math.pow(commercial.int / 2000, 2);
    actualVelocityMs = round((qLs / 1000) / areaM2, 2);
  }

  return {
    valid: true,
    qLs: round(qLs, 4),
    dMinMm: round(dMinMm, 2),
    commercial,
    actualVelocityMs,
  };
}

/**
 * Coefficiente di dilatazione acqua (e) rispetto a 10°C in funzione di Tmax (°C).
 */
const EXPANSION_TABLE = [
  [40, 0.0078],
  [50, 0.0121],
  [60, 0.0171],
  [70, 0.0227],
  [80, 0.0290],
  [90, 0.0359],
  [95, 0.0396],
  [100, 0.0434],
];

export function getExpansionCoeff(tMaxC) {
  if (tMaxC <= EXPANSION_TABLE[0][0]) return EXPANSION_TABLE[0][1];
  const last = EXPANSION_TABLE[EXPANSION_TABLE.length - 1];
  if (tMaxC >= last[0]) return last[1];

  for (let i = 0; i < EXPANSION_TABLE.length - 1; i++) {
    const [t1, e1] = EXPANSION_TABLE[i];
    const [t2, e2] = EXPANSION_TABLE[i + 1];
    if (tMaxC >= t1 && tMaxC <= t2) {
      const ratio = (tMaxC - t1) / (t2 - t1);
      return e1 + ratio * (e2 - e1);
    }
  }
  return 0.029;
}

const COMMERCIAL_VESSELS_L = [8, 12, 18, 24, 35, 50, 80, 100, 150, 200, 300, 500];

/**
 * RF-01.4 — Dimensionamento vaso di espansione chiuso (riscaldamento).
 * Vn = (Vi * e * (Pf + 1)) / (Pf - Pi)
 */
export function calcExpansionVessel({
  waterVolumeL,
  tMaxC = 80,
  prechargeBar = 1.0,
  maxPressureBar = 2.5,
  safetyMarginPct = 10,
}) {
  const Vi = parseDecimal(waterVolumeL);
  const tMax = parseDecimal(tMaxC);
  const Pi = parseDecimal(prechargeBar);
  const Pf = parseDecimal(maxPressureBar);
  const margin = parseDecimal(safetyMarginPct);

  if (!isPositive(Vi) || !isPositive(tMax) || !isNonNegative(Pi) || !isPositive(Pf) || !isNonNegative(margin)) {
    return { valid: false, error: 'Inserisci valori validi per volume, temperatura e pressioni.' };
  }
  if (Pf <= Pi) {
    return { valid: false, error: 'La pressione massima di esercizio (Pf) deve superare la precarica (Pi).' };
  }

  const coeffE = getExpansionCoeff(tMax);
  const expansionVolumeL = Vi * coeffE;
  const minNominalL = (expansionVolumeL * (Pf + 1)) / (Pf - Pi);
  const withMarginL = minNominalL * (1 + margin / 100);
  const suggestedVesselL =
    COMMERCIAL_VESSELS_L.find((size) => size >= withMarginL) ||
    COMMERCIAL_VESSELS_L[COMMERCIAL_VESSELS_L.length - 1];

  return {
    valid: true,
    coeffE: round(coeffE, 4),
    expansionVolumeL: round(expansionVolumeL, 2),
    minNominalL: round(minNominalL, 2),
    withMarginL: round(withMarginL, 2),
    suggestedVesselL,
    oversized: withMarginL > COMMERCIAL_VESSELS_L[COMMERCIAL_VESSELS_L.length - 1],
  };
}
