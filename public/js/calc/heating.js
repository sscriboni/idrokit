/**
 * RF-01.1 — Fabbisogno termico volumetrico
 * RF-01.2 — Dimensionamento radiatori con correzione ΔT (EN 442)
 * RF-04.4 — Stima climatizzazione (BTU/h e taglia split)
 */
import { parseDecimal, round, isPositive, isNonNegative } from './utils.js';

export const THERMAL_COEFF_PRESETS = [
  { label: 'Nuova costruzione / Classe A-B (25 W/m³)', value: 25 },
  { label: 'Buon isolamento / Ristrutturato (30 W/m³)', value: 30 },
  { label: 'Isolamento medio anni \'80-\'90 (35 W/m³)', value: 35 },
  { label: 'Scarso isolamento / Zona fredda (40 W/m³)', value: 40 },
  { label: 'Edificio datato / Esposizione critica (45 W/m³)', value: 45 },
];

export function calcThermalLoad({ lengthM, widthM, heightM, coeffWPerM3 }) {
  const L = parseDecimal(lengthM);
  const W = parseDecimal(widthM);
  const H = parseDecimal(heightM);
  const c = parseDecimal(coeffWPerM3);

  if (!isPositive(L) || !isPositive(W) || !isPositive(H) || !isPositive(c)) {
    return { valid: false, error: 'Inserisci dimensioni e coefficiente termico maggiori di zero.' };
  }

  const areaM2 = L * W;
  const volumeM3 = areaM2 * H;
  const powerW = volumeM3 * c;
  const powerKw = powerW / 1000;
  const powerKcalH = powerKw * 859.8452;

  return {
    valid: true,
    areaM2: round(areaM2, 2),
    volumeM3: round(volumeM3, 2),
    powerW: round(powerW, 0),
    powerKw: round(powerKw, 2),
    powerKcalH: round(powerKcalH, 0),
  };
}

/**
 * Dimensionamento radiatori secondo EN 442:
 * Phi_eff = Phi_50 * (DeltaT_eff / 50)^n
 */
export function calcRadiatorSizing({
  requiredW,
  yieldDt50W,
  tFlowC = 70,
  tReturnC = 55,
  tRoomC = 20,
  exponentN = 1.3,
}) {
  const req = parseDecimal(requiredW);
  const phi50 = parseDecimal(yieldDt50W);
  const tm = parseDecimal(tFlowC);
  const tr = parseDecimal(tReturnC);
  const ta = parseDecimal(tRoomC);
  const n = parseDecimal(exponentN);

  if (!isPositive(req) || !isPositive(phi50) || !isPositive(n)) {
    return { valid: false, error: 'Inserisci potenza richiesta, resa a ΔT50 ed esponente n > 0.' };
  }
  if (!Number.isFinite(tm) || !Number.isFinite(tr) || !Number.isFinite(ta)) {
    return { valid: false, error: 'Inserisci temperature valide.' };
  }
  if (tm <= tr) {
    return { valid: false, error: 'La temperatura di mandata deve essere superiore al ritorno.' };
  }

  const dtEff = (tm + tr) / 2 - ta;
  if (dtEff <= 0) {
    return { valid: false, error: 'Il salto termico effettivo ΔT deve essere maggiore di 0 °C.' };
  }

  const correctionFactor = Math.pow(dtEff / 50, n);
  const elementYieldW = phi50 * correctionFactor;
  const elements = Math.ceil(req / elementYieldW);
  const totalYieldW = elements * elementYieldW;

  return {
    valid: true,
    dtEff: round(dtEff, 1),
    correctionFactor: round(correctionFactor, 3),
    elementYieldW: round(elementYieldW, 1),
    elements,
    totalYieldW: round(totalYieldW, 0),
    surplusPct: round(((totalYieldW - req) / req) * 100, 1),
  };
}

export const EXPOSURE_FACTORS = {
  nord: { label: 'Nord / Ombreggiato (×0,90)', factor: 0.9 },
  est_ovest: { label: 'Est / Ovest (×1,00)', factor: 1.0 },
  sud: { label: 'Sud / Molto soleggiato (×1,15)', factor: 1.15 },
  attico: { label: 'Sottotetto / Ultimo piano (×1,25)', factor: 1.25 },
};

const SPLIT_SIZES_BTU = [7000, 9000, 12000, 15000, 18000, 21000, 24000, 30000];

export function calcCoolingBtu({
  volumeM3,
  exposure = 'est_ovest',
  windowAreaM2 = 2,
  occupants = 2,
  extraLoadW = 0,
}) {
  const vol = parseDecimal(volumeM3);
  const win = parseDecimal(windowAreaM2);
  const occ = parseDecimal(occupants);
  const extraW = parseDecimal(extraLoadW);

  if (!isPositive(vol) || !isNonNegative(win) || !isNonNegative(occ) || !isNonNegative(extraW)) {
    return { valid: false, error: 'Inserisci un volume > 0 e valori non negativi.' };
  }

  const expObj = EXPOSURE_FACTORS[exposure] || EXPOSURE_FACTORS.est_ovest;
  // Base 125 BTU/h per m³ corretta per esposizione + apporti solari/interni
  const baseBtu = vol * 125 * expObj.factor;
  const windowBtu = win * 400;
  const peopleBtu = occ * 450;
  const extraBtu = extraW * 3.412142;

  const totalBtu = baseBtu + windowBtu + peopleBtu + extraBtu;
  const coolingKw = totalBtu / 3412.142;
  const suggestedSplitBtu =
    SPLIT_SIZES_BTU.find((size) => size >= totalBtu) ||
    SPLIT_SIZES_BTU[SPLIT_SIZES_BTU.length - 1];

  return {
    valid: true,
    totalBtu: round(totalBtu, 0),
    coolingKw: round(coolingKw, 2),
    suggestedSplitBtu,
    multiSplitRecommended: totalBtu > 24000,
  };
}
