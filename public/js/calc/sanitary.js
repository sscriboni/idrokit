/**
 * RF-02.1 — Unità di Carico (UC) e portata di progetto (UNI 9182)
 * RF-02.3 — Verifica pressione disponibile all'utenza sfavorita
 * RF-02.4 — Bollitore ACS e vaso di espansione sanitario (3-6 bar)
 */
import { parseDecimal, round, isPositive, isNonNegative } from './utils.js';
import { findCommercialPipe } from './converter.js';

export const SANITARY_FIXTURES_UC = [
  { key: 'wc_cassetta', label: 'WC con cassetta', uc: 1.5 },
  { key: 'lavabo', label: 'Lavabo', uc: 1.0 },
  { key: 'bidet', label: 'Bidet', uc: 1.0 },
  { key: 'doccia', label: 'Doccia', uc: 2.0 },
  { key: 'vasca', label: 'Vasca da bagno', uc: 2.5 },
  { key: 'lavello', label: 'Lavello cucina', uc: 2.0 },
  { key: 'lavatrice', label: 'Lavatrice', uc: 2.0 },
  { key: 'lavastoviglie', label: 'Lavastoviglie', uc: 1.5 },
  { key: 'rubinetto_ext', label: 'Rubinetto giardino', uc: 2.5 },
];

/**
 * Curva di contemporaneità indicativa UNI 9182 (residenziale, apparecchi con cassetta):
 * coppie [UC_totali, Portata_l_s] per interpolazione lineare.
 */
const UNI9182_CURVE = [
  [0, 0],
  [2, 0.15],
  [5, 0.25],
  [10, 0.40],
  [15, 0.52],
  [20, 0.62],
  [30, 0.80],
  [40, 0.96],
  [60, 1.24],
  [80, 1.48],
  [100, 1.70],
  [150, 2.20],
  [200, 2.65],
  [300, 3.45],
];

function interpolateUcFlowLs(totalUc) {
  if (totalUc <= 0) return 0;
  for (let i = 0; i < UNI9182_CURVE.length - 1; i++) {
    const [u1, q1] = UNI9182_CURVE[i];
    const [u2, q2] = UNI9182_CURVE[i + 1];
    if (totalUc >= u1 && totalUc <= u2) {
      return q1 + ((totalUc - u1) / (u2 - u1)) * (q2 - q1);
    }
  }
  // Estrapolazione prudenziale oltre 300 UC
  return 3.45 + (totalUc - 300) * 0.007;
}

/**
 * Calcola UC totali, portata di punta (l/s e l/min) e diametro consigliato (v=1.5 m/s).
 * @param {Record<string, number>} counts Mappa { fixtureKey: quantity }
 * @param {string} [material='multistrato']
 */
export function calcSanitaryLoadUni9182(counts = {}, material = 'multistrato') {
  let totalUc = 0;
  let totalFixtures = 0;

  for (const f of SANITARY_FIXTURES_UC) {
    const qty = Math.max(0, Math.floor(Number(counts[f.key] || 0)));
    if (qty > 0) {
      totalUc += qty * f.uc;
      totalFixtures += qty;
    }
  }

  if (totalUc <= 0) {
    return { valid: false, error: 'Seleziona almeno un apparecchio sanitario.' };
  }

  const peakFlowLs = interpolateUcFlowLs(totalUc);
  const peakFlowLmin = peakFlowLs * 60;
  const dMinMm = 35.6825 * Math.sqrt(peakFlowLs / 1.5);
  const commercial = findCommercialPipe(dMinMm, material);

  return {
    valid: true,
    totalFixtures,
    totalUc: round(totalUc, 1),
    peakFlowLs: round(peakFlowLs, 3),
    peakFlowLmin: round(peakFlowLmin, 1),
    dMinMm: round(dMinMm, 1),
    commercial,
  };
}

/**
 * RF-02.3 — Verifica pressione disponibile all'utenza sfavorita.
 * P_res = P_rete - (H/10) - dP_dist - dP_loc
 */
export function calcAvailablePressure({
  networkBar,
  heightDiffM,
  pipeLengthM,
  unitLossMbarPerM = 15,
  localLossPct = 30,
  minRequiredBar = 1.5,
}) {
  const pNet = parseDecimal(networkBar);
  const h = parseDecimal(heightDiffM);
  const len = parseDecimal(pipeLengthM);
  const jMbarM = parseDecimal(unitLossMbarPerM);
  const locPct = parseDecimal(localLossPct);
  const pMin = parseDecimal(minRequiredBar);

  if (
    !isPositive(pNet) ||
    !isNonNegative(h) ||
    !isNonNegative(len) ||
    !isNonNegative(jMbarM) ||
    !isNonNegative(locPct) ||
    !isPositive(pMin)
  ) {
    return { valid: false, error: 'Inserisci valori validi per pressione di rete, dislivello e perdite.' };
  }

  const geodeticBar = h / 10; // 1 bar ogni 10 m
  const distributedBar = (len * jMbarM) / 1000;
  const localizedBar = distributedBar * (locPct / 100);
  const totalLossesBar = geodeticBar + distributedBar + localizedBar;
  const residualBar = pNet - totalLossesBar;

  let status = 'OK';
  let note = 'Pressione residua sufficiente per il corretto funzionamento dell\'utenza.';
  if (residualBar < pMin) {
    status = 'INSUFFICIENTE';
    note = 'Pressione residua sotto soglia: valutare aumento diametri o gruppo di pressurizzazione (autoclave).';
  } else if (residualBar < pMin + 0.5) {
    status = 'LIMITE';
    note = 'Margine di pressione ridotto: verificare eventuali riduttori o filtri a monte.';
  }

  return {
    valid: true,
    geodeticBar: round(geodeticBar, 2),
    distributedBar: round(distributedBar, 2),
    localizedBar: round(localizedBar, 2),
    totalLossesBar: round(totalLossesBar, 2),
    residualBar: round(residualBar, 2),
    status,
    note,
  };
}

const COMMERCIAL_BOILERS_L = [80, 100, 120, 150, 200, 300, 500, 800, 1000];
const SANITARY_VESSELS_L = [5, 8, 12, 18, 24, 35, 50, 80, 100];

/**
 * RF-02.4 — Stima volume bollitore ACS e vaso di espansione sanitario (3–6 bar).
 */
export function calcDhwBoilerAndVessel({
  occupants,
  bathrooms = 1,
  usageProfile = 'medio', // 'basso' | 'medio' | 'alto'
  prechargeBar = 3.0,
  safetyValveBar = 6.0,
}) {
  const occ = parseDecimal(occupants);
  const bath = parseDecimal(bathrooms);
  const pi = parseDecimal(prechargeBar);
  const ps = parseDecimal(safetyValveBar);

  if (!isPositive(occ) || !isPositive(bath) || !isPositive(pi) || !isPositive(ps)) {
    return { valid: false, error: 'Inserisci occupanti, bagni e pressioni maggiori di zero.' };
  }
  if (ps <= pi + 0.5) {
    return { valid: false, error: 'La taratura valvola sicurezza (Ps) deve superare la precarica (Pi) di almeno 0,5 bar.' };
  }

  const litersPerPerson = usageProfile === 'basso' ? 35 : usageProfile === 'alto' ? 65 : 50;
  const bathBonus = Math.max(0, bath - 1) * 30;
  const estimatedBoilerL = occ * litersPerPerson + bathBonus;
  const suggestedBoilerL =
    COMMERCIAL_BOILERS_L.find((s) => s >= estimatedBoilerL) ||
    COMMERCIAL_BOILERS_L[COMMERCIAL_BOILERS_L.length - 1];

  // Vaso sanitario: deltaT 10°C -> 60°C (e ≈ 0.0171), Pf = Ps - 0.5 bar
  const coeffE = 0.0171;
  const pf = ps - 0.5;
  const expansionL = suggestedBoilerL * coeffE;
  const minVesselL = (expansionL * (pf + 1)) / (pf - pi);
  const suggestedVesselL =
    SANITARY_VESSELS_L.find((s) => s >= minVesselL) ||
    SANITARY_VESSELS_L[SANITARY_VESSELS_L.length - 1];

  return {
    valid: true,
    estimatedBoilerL: round(estimatedBoilerL, 0),
    suggestedBoilerL,
    expansionL: round(expansionL, 2),
    minVesselL: round(minVesselL, 2),
    suggestedVesselL,
  };
}
