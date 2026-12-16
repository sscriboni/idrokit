/**
 * RF-03.2 — Scarichi (UNI EN 12056) e pluviali
 * RF-01.5 — Pavimento radiante (lunghezza tubo e numero circuiti)
 */
import { parseDecimal, round, isPositive, isNonNegative } from './utils.js';

export const DRAIN_FIXTURES_DU = [
  { key: 'wc', label: 'WC (cassetta 6-9 L)', du: 2.0 },
  { key: 'lavabo', label: 'Lavabo / Bidet', du: 0.5 },
  { key: 'doccia', label: 'Doccia', du: 0.6 },
  { key: 'vasca', label: 'Vasca da bagno', du: 0.8 },
  { key: 'lavello', label: 'Lavello cucina', du: 0.8 },
  { key: 'lavatrice', label: 'Lavatrice / Lavastoviglie', du: 0.8 },
  { key: 'pozzetto', label: 'Piletta a pavimento', du: 0.8 },
];

/**
 * Calcola portata di scarico UNI EN 12056-2 (Q_ww = K * sqrt(ΣDU)) e diametro consigliato.
 */
export function calcDrainUni12056({ counts = {}, freqFactorK = 0.5, hasWc = false }) {
  let totalDu = 0;
  let wcPresent = Boolean(hasWc);

  for (const f of DRAIN_FIXTURES_DU) {
    const qty = Math.max(0, Math.floor(Number(counts[f.key] || 0)));
    if (qty > 0) {
      totalDu += qty * f.du;
      if (f.key === 'wc') wcPresent = true;
    }
  }

  const k = parseDecimal(freqFactorK);
  if (totalDu <= 0 || !isPositive(k)) {
    return { valid: false, error: 'Seleziona almeno un apparecchio di scarico.' };
  }

  const flowLs = k * Math.sqrt(totalDu);

  // Proposta diametro commerciale (grado riempimento 0,5, pendenza 1-2%)
  let suggestedDnMm = 50;
  if (wcPresent) {
    if (flowLs <= 2.5) suggestedDnMm = 110;
    else if (flowLs <= 4.5) suggestedDnMm = 125;
    else suggestedDnMm = 160;
  } else {
    if (flowLs <= 0.5) suggestedDnMm = 40;
    else if (flowLs <= 1.0) suggestedDnMm = 50;
    else if (flowLs <= 1.8) suggestedDnMm = 75;
    else if (flowLs <= 2.5) suggestedDnMm = 90;
    else suggestedDnMm = 110;
  }

  return {
    valid: true,
    totalDu: round(totalDu, 1),
    flowLs: round(flowLs, 2),
    suggestedDnMm,
    wcPresent,
  };
}

/**
 * RF-03.2 — Portata e dimensionamento pluviali.
 * Capacità indicativa pluviale verticale (gronda piena): Ø80 ≈ 1.7 l/s, Ø100 ≈ 3.2 l/s, Ø120 ≈ 5.2 l/s.
 */
const DOWNPIPE_CAPACITY = [
  { dnMm: 80, maxLs: 1.7 },
  { dnMm: 100, maxLs: 3.2 },
  { dnMm: 120, maxLs: 5.2 },
];

export function calcRainwaterDownpipes({
  roofAreaM2,
  rainIntensityLsM2 = 0.03,
  downpipeDnMm = 100,
}) {
  const area = parseDecimal(roofAreaM2);
  const intensity = parseDecimal(rainIntensityLsM2);
  const dn = Number(downpipeDnMm) || 100;

  if (!isPositive(area) || !isPositive(intensity)) {
    return { valid: false, error: 'Inserisci superficie tetto (m²) e intensità pioggia > 0.' };
  }

  const flowLs = area * intensity;
  const pipeObj = DOWNPIPE_CAPACITY.find((p) => p.dnMm === dn) || DOWNPIPE_CAPACITY[1];
  const minDownpipes = Math.max(1, Math.ceil(flowLs / pipeObj.maxLs));

  return {
    valid: true,
    flowLs: round(flowLs, 2),
    flowLmin: round(flowLs * 60, 0),
    downpipeDnMm: pipeObj.dnMm,
    capacityPerPipeLs: pipeObj.maxLs,
    minDownpipes,
  };
}

/**
 * RF-01.5 — Dimensionamento rapido pavimento radiante.
 */
export function calcRadiantFloor({
  areaM2,
  pitchCm = 15,
  adductionLengthM = 8,
  maxLoopLengthM = 110,
  pipeInnerMm = 13,
}) {
  const area = parseDecimal(areaM2);
  const pitch = parseDecimal(pitchCm);
  const addM = parseDecimal(adductionLengthM);
  const maxLoop = parseDecimal(maxLoopLengthM);
  const dInt = parseDecimal(pipeInnerMm);

  if (!isPositive(area) || !isPositive(pitch) || !isNonNegative(addM) || !isPositive(maxLoop) || !isPositive(dInt)) {
    return { valid: false, error: 'Inserisci superficie, passo, lunghezza max circuito e Ø interno validi.' };
  }

  const pitchM = pitch / 100;
  const serpentineM = area / pitchM;
  // Stima iniziale circuiti includendo adduzione (andata + ritorno per ciascun circuito)
  let circuits = Math.max(1, Math.ceil((serpentineM + addM * 2) / maxLoop));
  let totalPipeM = serpentineM + circuits * addM * 2;
  let lengthPerCircuitM = totalPipeM / circuits;

  // Ricalcola se l'aggiunta di adduzioni fa superare maxLoop
  while (lengthPerCircuitM > maxLoop && circuits < 50) {
    circuits++;
    totalPipeM = serpentineM + circuits * addM * 2;
    lengthPerCircuitM = totalPipeM / circuits;
  }

  const waterVolumeL = (Math.PI * dInt * dInt * totalPipeM) / 4000;

  return {
    valid: true,
    serpentineM: round(serpentineM, 1),
    totalPipeM: round(totalPipeM, 1),
    circuits,
    lengthPerCircuitM: round(lengthPerCircuitM, 1),
    waterVolumeL: round(waterVolumeL, 2),
  };
}
