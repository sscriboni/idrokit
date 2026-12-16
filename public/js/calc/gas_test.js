/**
 * RF-05.2 — Contenuto d'acqua tubazioni e dosaggio chimico
 * RF-04.3 — Prova di tenuta impianti gas (UNI 11137)
 */
import { parseDecimal, round, isPositive, isNonNegative } from './utils.js';

/**
 * Calcola il volume interno totale (in litri / dm³) di un elenco di tratte.
 * @param {Array<{innerMm: number|string, lengthM: number|string}>} segments
 */
export function calcPipeVolume(segments = []) {
  if (!Array.isArray(segments) || segments.length === 0) {
    return { valid: false, error: 'Aggiungi almeno una tratta di tubazione.' };
  }

  let totalLiters = 0;
  let totalLengthM = 0;
  const details = [];

  for (const seg of segments) {
    const d = parseDecimal(seg.innerMm);
    const len = parseDecimal(seg.lengthM);
    if (!isPositive(d) || !isPositive(len)) {
      return { valid: false, error: 'Ogni tratta deve avere diametro interno (mm) e lunghezza (m) > 0.' };
    }
    const volL = (Math.PI * d * d * len) / 4000; // 1 L = 1 dm³
    totalLiters += volL;
    totalLengthM += len;
    details.push({
      innerMm: d,
      lengthM: len,
      volumeL: round(volL, 3),
    });
  }

  return {
    valid: true,
    totalLiters: round(totalLiters, 3),
    totalDm3: round(totalLiters, 3),
    totalLengthM: round(totalLengthM, 2),
    details,
  };
}

/**
 * Calcola il dosaggio chimico (glicole / inibitore) in litri.
 */
export function calcChemicalDosing({ totalVolumeL, percentage }) {
  const vol = parseDecimal(totalVolumeL);
  const pct = parseDecimal(percentage);

  if (!isPositive(vol) || !isNonNegative(pct) || pct > 100) {
    return { valid: false, error: 'Inserisci un volume > 0 e una percentuale tra 0 e 100%.' };
  }

  const productL = vol * (pct / 100);
  const waterL = vol - productL;

  return {
    valid: true,
    productL: round(productL, 2),
    waterL: round(waterL, 2),
  };
}

/**
 * RF-04.3 — Prova di tenuta impianti gas esistenti (UNI 11137 — metodo caduta di pressione).
 * Q_d [dm³/h] = V_i [dm³] * (Δp [mbar] / 1013.25) * (60 / t [min])
 */
export const UNI11137_LIMITS = {
  metano: { label: 'Gas Naturale (Metano)', suitableMax: 1.0, tempMax: 5.0 },
  gpl: { label: 'GPL', suitableMax: 0.4, tempMax: 2.0 },
};

export function calcGasTightnessUni11137({
  volumeDm3,
  deltaPMbar,
  durationMin,
  gasType = 'metano',
}) {
  const Vi = parseDecimal(volumeDm3);
  const dp = parseDecimal(deltaPMbar);
  const t = parseDecimal(durationMin);

  if (!isPositive(Vi) || !isNonNegative(dp) || !isPositive(t)) {
    return {
      valid: false,
      error: 'Inserisci volume interno > 0, caduta di pressione Δp ≥ 0 e durata prova > 0 min.',
    };
  }

  const limits = UNI11137_LIMITS[gasType] || UNI11137_LIMITS.metano;
  const leakRateDm3h = Vi * (dp / 1013.25) * (60 / t);

  let status = 'IDONEO';
  let statusLabel = 'IDONEO';
  let note = 'Dispersione entro il limite di idoneità al funzionamento (UNI 11137).';

  if (leakRateDm3h > limits.tempMax) {
    status = 'NON_IDONEO';
    statusLabel = 'NON IDONEO';
    note = 'Dispersione oltre la soglia critica: l\'impianto non può essere mantenuto in esercizio.';
  } else if (leakRateDm3h > limits.suitableMax) {
    status = 'IDONEITA_TEMPORANEA';
    statusLabel = 'IDONEITÀ TEMPORANEA';
    note = 'Idoneità temporanea al funzionamento (ripristino tenuta richiesto entro 30 giorni secondo UNI 11137).';
  }

  return {
    valid: true,
    gasLabel: limits.label,
    volumeDm3: round(Vi, 3),
    leakRateDm3h: round(leakRateDm3h, 3),
    suitableMax: limits.suitableMax,
    tempMax: limits.tempMax,
    status,
    statusLabel,
    note,
  };
}
