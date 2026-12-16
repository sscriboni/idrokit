/**
 * RF-03.1 — Pendenza scarichi e ingombro nel massetto.
 * RF-05.1 — Geometria e offset tubazioni a 45°.
 */
import { parseDecimal, round, isPositive, isNonNegative } from './utils.js';

/**
 * Calcola dislivello e spessore minimo massetto.
 * @param {object} params
 * @param {number|string} params.lengthM Lunghezza tratta in metri
 * @param {number|string} params.slopePct Pendenza in percentuale (es. 1.5 = 1,5%)
 * @param {number|string} params.pipeOuterMm Diametro esterno tubo in mm (es. 40, 50, 110)
 * @param {number|string} [params.coverMm=20] Copertura superiore minima in mm
 */
export function calcDrainSlope({ lengthM, slopePct, pipeOuterMm, coverMm = 20 }) {
  const L = parseDecimal(lengthM);
  const p = parseDecimal(slopePct);
  const dExt = parseDecimal(pipeOuterMm);
  const cov = parseDecimal(coverMm);

  if (!isPositive(L) || !isNonNegative(p) || !isPositive(dExt) || !isNonNegative(cov)) {
    return { valid: false, error: 'Inserisci valori validi (lunghezza e diametro > 0).' };
  }

  const dropMm = L * 1000 * (p / 100);
  const dropCm = dropMm / 10;
  const minScreedMm = dropMm + dExt + cov;
  const minScreedCm = minScreedMm / 10;

  let warning = null;
  if (p < 0.5) {
    warning = 'Pendenza inferiore allo 0,5%: rischio ristagno e depositi.';
  } else if (p > 5) {
    warning = 'Pendenza superiore al 5%: rischio separazione liquidi/solidi.';
  }

  return {
    valid: true,
    dropMm: round(dropMm, 1),
    dropCm: round(dropCm, 2),
    minScreedMm: round(minScreedMm, 1),
    minScreedCm: round(minScreedCm, 2),
    warning,
  };
}

/**
 * Calcola tratto obliquo a 45° e quota netta di taglio.
 * @param {object} params
 * @param {number|string} params.offsetMm Spostamento laterale (asse-asse) in mm
 * @param {number|string} [params.fittingDeductionMm=0] Ingombro singolo raccordo a 45° in mm (sottratto 2 volte)
 */
export function calcOffset45({ offsetMm, fittingDeductionMm = 0 }) {
  const s = parseDecimal(offsetMm);
  const ded = parseDecimal(fittingDeductionMm);

  if (!isPositive(s) || !isNonNegative(ded)) {
    return { valid: false, error: 'Inserisci uno spostamento > 0 e un ingombro ≥ 0.' };
  }

  const obliqueMm = s * Math.SQRT2;
  const cutLengthMm = obliqueMm - 2 * ded;

  return {
    valid: true,
    obliqueMm: round(obliqueMm, 1),
    obliqueCm: round(obliqueMm / 10, 2),
    cutLengthMm: round(Math.max(0, cutLengthMm), 1),
    cutLengthCm: round(Math.max(0, cutLengthMm) / 10, 2),
    advanceMm: round(s, 1), // avanzamento assiale a 45° = spostamento
    warning: cutLengthMm <= 0
      ? 'L\'ingombro dei due raccordi supera la lunghezza obliqua: impossibile inserire uno spezzone.'
      : null,
  };
}
